from __future__ import annotations

import asyncio
import json
import re
import time
from typing import Any, Dict, List, Optional, Tuple, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import LLMNode


_DOLLAR_PATTERN = re.compile(
    r"\$(?!\{)([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\[\d+\])*)(?:&)?"
)
_DOLLAR_FULL_PATTERN = re.compile(
    r"^\$(?!\{)([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\[\d+\])*)(?:&)?$"
)


def _to_int(value: Any, default: int = 0) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return int(value)
    try:
        return int(value)
    except Exception:
        return default


def _stringify_prompt_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _parse_path(expr: str) -> Tuple[Optional[str], List[Any]]:
    if not expr:
        return None, []
    m = re.match(r"^([A-Za-z_][A-Za-z0-9_-]*)", expr)
    if not m:
        return None, []
    root = m.group(1)
    i = m.end()
    segments: List[Any] = []
    while i < len(expr):
        ch = expr[i]
        if ch == ".":
            m2 = re.match(r"\.([A-Za-z_][A-Za-z0-9_-]*)", expr[i:])
            if not m2:
                break
            segments.append(m2.group(1))
            i += len(m2.group(0))
            continue
        if ch == "[":
            m3 = re.match(r"\[(\d+)\]", expr[i:])
            if not m3:
                break
            segments.append(int(m3.group(1)))
            i += len(m3.group(0))
            continue
        break
    return root, segments


def _resolve_dollar_expr(expr: str, inputs_by_name: Dict[str, Any], context: ExecutionContext) -> Any:
    root, segments = _parse_path(expr)
    if not root:
        return None

    has_input_root = root in inputs_by_name
    current: Any = inputs_by_name.get(root)
    if current is None and not has_input_root:
        current = context.get_variable(root)

    seg_index = 0
    if current is None and seg_index < len(segments) and isinstance(segments[seg_index], str):
        alt_key = f"{root}.{segments[seg_index]}"
        alt_val = context.get_variable(alt_key)
        if alt_val is not None:
            current = alt_val
            seg_index += 1

    for seg in segments[seg_index:]:
        if current is None:
            return None
        if isinstance(seg, int):
            if isinstance(current, (list, tuple)) and 0 <= seg < len(current):
                current = current[seg]
                continue
            return None

        if isinstance(current, dict):
            current = current.get(seg)
            continue
        if hasattr(current, seg):
            current = getattr(current, seg)
            continue
        return None

    return current


def _render_template_value(raw: Any, inputs_by_name: Dict[str, Any], context: ExecutionContext) -> Any:
    if raw is None:
        return None
    if not isinstance(raw, str):
        return raw

    full_match = _DOLLAR_FULL_PATTERN.fullmatch(raw)
    if full_match:
        expr = full_match.group(1)
        return _resolve_dollar_expr(expr, inputs_by_name, context)

    if "$" in raw:
        def repl(match: re.Match) -> str:
            expr = match.group(1)
            val = _resolve_dollar_expr(expr, inputs_by_name, context)
            return _stringify_prompt_value(val)

        raw = _DOLLAR_PATTERN.sub(repl, raw)

    resolved = context.resolve_value(raw)
    if isinstance(resolved, (dict, list)):
        return json.dumps(resolved, ensure_ascii=False)
    return resolved


async def call_llm_provider(context: ExecutionContext, payload: Dict[str, Any]) -> Dict[str, Any]:
    provider = (
        context.get_resource("llm_provider")
        or context.get_resource("llmProvider")
        or context.get_resource("llm")
    )
    if provider is None:
        raise RuntimeError(i18n_t("errors.llm_provider_is_not_configured_executioncontext"))

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"content": "" if res is None else str(res), "raw": res}

    for method_name in ("call", "invoke", "chat", "complete", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"content": "" if res is None else str(res), "raw": res}

    raise RuntimeError(i18n_t("errors.llm_provider_must_be_callable_or_implement_call"))


class LLMExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "llm"

    def validate(self, node: "LLMNode") -> ValidationResult:
        errors: List[str] = []
        model_id = str(getattr(node, "modelId", "") or "").strip()
        if not model_id:
            errors.append("modelId is required")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "LLMNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)

            model_id = str(getattr(node, "modelId", "") or "").strip()
            if not model_id:
                raise ValueError(i18n_t("errors.modelid_is_required"))

            inputs_by_name: Dict[str, Any] = {}
            for p in getattr(node, "inParams", None) or []:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if not p_name:
                    continue
                key = str(p_name).strip()
                if not key:
                    continue
                if key in inputs:
                    inputs_by_name[key] = inputs[key]
                elif p_id and p_id in inputs:
                    inputs_by_name[key] = inputs[p_id]

            raw_sys = getattr(node, "sysPrompt", None)
            raw_ctx = getattr(node, "contextText", None)
            raw_user = getattr(node, "userPrompt", None)

            sys_prompt = _render_template_value(raw_sys, inputs_by_name, context)
            ctx_text = _render_template_value(raw_ctx, inputs_by_name, context)
            user_prompt = _render_template_value(raw_user, inputs_by_name, context)

            img_vars: List[Any] = getattr(node, "imgVars", None) or []
            resolved_imgs: List[Any] = [
                _render_template_value(v, inputs_by_name, context) for v in img_vars
            ]

            semantic_inputs = dict(inputs_by_name)

            payload = {
                "modelId": model_id,
                "sysPrompt": _stringify_prompt_value(sys_prompt),
                "contextText": _stringify_prompt_value(ctx_text),
                "userPrompt": _stringify_prompt_value(user_prompt),
                "images": resolved_imgs,
                "inputs": semantic_inputs,
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
            }

            resp = await call_llm_provider(context, payload)

            content = resp.get("content")
            if content is None:
                content = resp.get("text") or resp.get("message") or ""
            content = "" if content is None else str(content)

            result = {
                "content": content,
                "raw": resp,
                "usage": resp.get("usage"),
                "model": resp.get("model") or model_id,
                "timeUsedMs": int((time.time() - start) * 1000),
            }

            delay_ms_raw = context.resolve_value(getattr(node, "delayAfterAction", 0))
            delay_ms = _to_int(delay_ms_raw, 0)
            if delay_ms > 0:
                await asyncio.sleep(delay_ms / 1000.0)

            out = self.build_outputs(node, result)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=out,
                inputs={
                    **semantic_inputs,
                    "modelId": model_id,
                    "sysPrompt": sys_prompt,
                    "contextText": ctx_text,
                    "userPrompt": user_prompt,
                    "images": resolved_imgs,
                },
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

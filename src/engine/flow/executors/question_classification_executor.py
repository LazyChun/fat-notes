from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from .llm_executor import call_llm_provider, _to_int
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import QuestionClassificationNode


def _to_str(value: Any) -> str:
    if value is None:
        return ""
    try:
        return str(value)
    except Exception:
        return ""


def _to_float(value: Any, default: float = 0.0) -> float:
    if value is None:
        return default
    if isinstance(value, bool):
        return float(int(value))
    try:
        return float(value)
    except Exception:
        return default


def _strip_code_fences(text: str) -> str:
    s = (text or "").strip()
    if s.startswith("```"):
        lines = s.splitlines()
        if len(lines) >= 2 and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        s = "\n".join(lines).strip()
    return s


def _extract_first_json_obj(text: str) -> Optional[Dict[str, Any]]:
    raw = _strip_code_fences(_to_str(text))
    if not raw:
        return None

    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            return parsed
        if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
            return parsed[0]
    except Exception:
        pass

    start = None
    depth = 0
    in_str = False
    escape = False

    for i, ch in enumerate(raw):
        if in_str:
            if escape:
                escape = False
                continue
            if ch == "\\":
                escape = True
                continue
            if ch == '"':
                in_str = False
            continue

        if ch == '"':
            in_str = True
            continue

        if ch == "{":
            if depth == 0:
                start = i
            depth += 1
            continue

        if ch == "}":
            if depth == 0:
                continue
            depth -= 1
            if depth == 0 and start is not None:
                candidate = raw[start : i + 1]
                try:
                    parsed = json.loads(candidate)
                    if isinstance(parsed, dict):
                        return parsed
                except Exception:
                    start = None
            continue

    return None


def _condition_to_dict(cond: Any) -> Dict[str, Any]:
    if cond is None:
        return {}
    if isinstance(cond, dict):
        return dict(cond)
    return {
        "id": getattr(cond, "id", None),
        "name": getattr(cond, "name", None),
        "conditionText": getattr(cond, "conditionText", None),
    }


def _normalize_confidence(value: Any) -> float:
    conf = _to_float(value, 0.0)
    if conf <= 0:
        return 0.0
    if conf > 1.0 and conf <= 100.0:
        return conf / 100.0
    if conf > 1.0:
        return 1.0
    return conf


class QuestionClassificationExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "questionClassification"

    def validate(self, node: "QuestionClassificationNode") -> ValidationResult:
        errors: List[str] = []
        model_id = str(getattr(node, "modelId", "") or "").strip()
        if not model_id:
            errors.append("modelId is required")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "QuestionClassificationNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        logs: List[str] = []
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)

            model_id = str(getattr(node, "modelId", "") or "").strip()
            if not model_id:
                raise ValueError(i18n_t("errors.modelid_is_required"))

            question = context.resolve_value(getattr(node, "questionText", None))
            if not _to_str(question).strip():
                question = inputs.get("questionText") or inputs.get("question") or inputs.get("input") or ""
            question = _to_str(question).strip()

            instruction = context.resolve_value(getattr(node, "instruction", None))
            if not _to_str(instruction).strip():
                instruction = inputs.get("instruction") or ""
            instruction = _to_str(instruction).strip()

            raw_conditions = getattr(node, "conditions", None) or []
            cond_dicts = [c for c in (_condition_to_dict(x) for x in raw_conditions) if c]
            if len(cond_dicts) > 50:
                cond_dicts = cond_dicts[:50]
                logs.append("conditions truncated to 50 items")

            condition_by_id: Dict[str, Dict[str, Any]] = {}
            normalized_conditions: List[Dict[str, Any]] = []
            for c in cond_dicts:
                cid = _to_str(c.get("id")).strip()
                name = _to_str(c.get("name")).strip()
                if not cid or not name:
                    continue
                condition_text = context.resolve_value(c.get("conditionText"))
                normalized = {
                    "id": cid,
                    "name": name,
                    "conditionText": _to_str(condition_text).strip() or None,
                }
                normalized_conditions.append(normalized)
                condition_by_id[cid] = normalized

            if not normalized_conditions:
                result = {
                    "hit": False,
                    "hitId": "",
                    "hitName": "",
                    "confidence": 0.0,
                    "reason": "conditions is empty",
                    "matches": [],
                    "raw": None,
                    "timeUsedMs": int((time.time() - start) * 1000),
                    "time_used(ms)": int((time.time() - start) * 1000),
                }
                delay_ms_raw = context.resolve_value(getattr(node, "delayAfterAction", 0))
                delay_ms = _to_int(delay_ms_raw, 0)
                if delay_ms > 0:
                    await asyncio.sleep(delay_ms / 1000.0)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=self.build_outputs(node, result),
                    inputs={**inputs, "modelId": model_id, "questionText": question, "instruction": instruction},
                    logs=logs,
                )

            candidates_lines: List[str] = []
            for c in normalized_conditions:
                if c.get("conditionText"):
                    candidates_lines.append(f'- id="{c["id"]}", name="{c["name"]}", condition="{c["conditionText"]}"')
                else:
                    candidates_lines.append(f'- id="{c["id"]}", name="{c["name"]}"')
            candidates_text = "\n".join(candidates_lines)

            default_instruction = (
                "你是一个问题分类器。根据候选分类列表，从中选择最匹配的一项。"
                "只输出 JSON 对象，不要输出额外文本。"
                'JSON 字段: hitId(string), confidence(number 0~1), reason(string), matches(array, 可选).'
                "若没有合适的分类，hitId 设为空字符串，confidence 设为 0。"
            )

            sys_prompt = instruction if instruction else default_instruction
            ctx_text = "候选分类列表：\n" + candidates_text
            user_prompt = "问题：\n" + (question or "")

            payload = {
                "type": "questionClassification",
                "modelId": model_id,
                "sysPrompt": sys_prompt,
                "contextText": ctx_text,
                "userPrompt": user_prompt,
                "inputs": dict(inputs),
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
                "conditions": list(normalized_conditions),
                "questionText": question,
                "instruction": instruction,
            }

            resp = await call_llm_provider(context, payload)

            content = resp.get("content")
            if content is None:
                content = resp.get("text") or resp.get("message") or ""
            content = _to_str(content)

            parsed = _extract_first_json_obj(content)
            if parsed is None and isinstance(resp.get("result"), dict):
                parsed = dict(resp.get("result"))
            if parsed is None and isinstance(resp.get("json"), dict):
                parsed = dict(resp.get("json"))
            if parsed is None:
                parsed = {}

            hit_id = _to_str(parsed.get("hitId") or parsed.get("id") or "").strip()
            confidence = _normalize_confidence(parsed.get("confidence") or parsed.get("score"))
            reason = _to_str(parsed.get("reason") or parsed.get("explain") or parsed.get("explanation") or "").strip()

            matches_raw = parsed.get("matches")
            matches: List[Dict[str, Any]] = []
            if isinstance(matches_raw, list):
                for item in matches_raw:
                    if not isinstance(item, dict):
                        continue
                    mid = _to_str(item.get("id") or "").strip()
                    if not mid:
                        continue
                    mname = _to_str(item.get("name") or condition_by_id.get(mid, {}).get("name") or "").strip()
                    mscore = item.get("score")
                    if mscore is None:
                        mscore = item.get("confidence")
                    mscore = _normalize_confidence(mscore)
                    matches.append(
                        {
                            "id": mid,
                            "name": mname,
                            "score": mscore,
                            "reason": _to_str(item.get("reason") or "").strip() or None,
                        }
                    )

            if not hit_id and matches:
                best = max(matches, key=lambda x: _to_float(x.get("score"), 0.0))
                hit_id = _to_str(best.get("id")).strip()
                confidence = max(confidence, _to_float(best.get("score"), 0.0))

            hit = bool(hit_id) and hit_id in condition_by_id
            hit_name = condition_by_id.get(hit_id, {}).get("name", "") if hit else ""
            if not hit:
                hit_id = ""
                hit_name = ""
                confidence = 0.0

            result = {
                "hit": hit,
                "hitId": hit_id,
                "hitName": hit_name,
                "confidence": confidence,
                "reason": reason,
                "matches": matches,
                "raw": {
                    "provider": resp,
                    "content": content,
                    "parsed": parsed,
                },
                "timeUsedMs": int((time.time() - start) * 1000),
                "time_used(ms)": int((time.time() - start) * 1000),
            }

            delay_ms_raw = context.resolve_value(getattr(node, "delayAfterAction", 0))
            delay_ms = _to_int(delay_ms_raw, 0)
            if delay_ms > 0:
                await asyncio.sleep(delay_ms / 1000.0)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs={
                    **inputs,
                    "modelId": model_id,
                    "questionText": question,
                    "instruction": instruction,
                    "conditions": normalized_conditions,
                },
                logs=logs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)


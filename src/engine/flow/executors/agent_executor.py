from __future__ import annotations

import asyncio
import re
import time
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from .llm_executor import call_llm_provider
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import AgentNode


def _to_int(value: Any, default: int = 0) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return int(value)
    try:
        return int(value)
    except Exception:
        return default


def _skill_to_dict(skill: Any) -> Dict[str, Any]:
    if skill is None:
        return {}
    if isinstance(skill, dict):
        return dict(skill)
    return {
        "id": getattr(skill, "id", None),
        "type": getattr(skill, "type", None),
        "objId": getattr(skill, "objId", None),
        "name": getattr(skill, "name", None),
    }


async def call_agent_provider(context: ExecutionContext, payload: Dict[str, Any]) -> Dict[str, Any]:
    provider = (
        context.get_resource("agent_provider")
        or context.get_resource("agentProvider")
        or context.get_resource("agent")
    )
    if provider is None:
        raise RuntimeError(i18n_t("errors.agent_provider_is_not_configured_executioncontex"))

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"content": "" if res is None else str(res), "raw": res}

    for method_name in ("call", "invoke", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"content": "" if res is None else str(res), "raw": res}

    raise RuntimeError(i18n_t("errors.agent_provider_must_be_callable_or_implement_cal"))


async def _execute_tool_calls(
    context: ExecutionContext,
    tool_calls: List[Any],
    skills: List[Dict[str, Any]],
    payload_base: Dict[str, Any],
) -> List[Dict[str, Any]]:
    provider = (
        context.get_resource("agent_tool_provider")
        or context.get_resource("agentToolProvider")
        or context.get_resource("tool_provider")
        or context.get_resource("toolProvider")
        or context.get_resource("skill_provider")
        or context.get_resource("skillProvider")
    )
    if provider is None:
        raise RuntimeError(i18n_t("errors.tool_provider_is_not_configured_executioncontext"))

    payload = {
        **payload_base,
        "toolCalls": tool_calls,
        "skills": skills,
    }

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, list):
            return list(res)
        if isinstance(res, dict):
            return [res]
        return [{"content": "" if res is None else str(res), "raw": res}]

    for method_name in ("execute", "call", "invoke", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, list):
            return list(res)
        if isinstance(res, dict):
            return [res]
        return [{"content": "" if res is None else str(res), "raw": res}]

    raise RuntimeError(i18n_t("errors.tool_provider_must_be_callable_or_implement_exec"))


def _norm_content(resp: Dict[str, Any]) -> str:
    content = resp.get("content")
    if content is None:
        content = resp.get("text") or resp.get("message") or ""
    return "" if content is None else str(content)


def _extract_tool_calls(resp: Dict[str, Any]) -> Optional[List[Any]]:
    for k in ("toolCalls", "tool_calls", "tools"):
        if k in resp:
            v = resp.get(k)
            if v is None:
                return None
            if isinstance(v, list):
                return v
            return [v]
    return None


def _messages_to_user_prompt(messages: List[Dict[str, Any]]) -> str:
    lines: List[str] = []
    for m in messages or []:
        if not isinstance(m, dict):
            continue
        role = "" if m.get("role") is None else str(m.get("role"))
        if role == "system":
            continue
        content = "" if m.get("content") is None else str(m.get("content"))
        content = content.strip()
        if not content:
            continue
        lines.append(f"{role}: {content}")
    return "\n".join(lines)


_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{12}$"
)


def _is_uuid_like(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    return _UUID_RE.fullmatch(value.strip()) is not None


def _build_inputs_view(node: Any, resolved_inputs: Dict[str, Any]) -> Dict[str, Any]:
    in_params = getattr(node, "inParams", None) or []

    if not in_params:
        return {str(k): v for k, v in (resolved_inputs or {}).items() if not _is_uuid_like(str(k))}

    view: Dict[str, Any] = {}
    for param in in_params:
        param_id = getattr(param, "id", None)
        param_name = str(getattr(param, "name", None) or "").strip()

        if param_name:
            if param_id is not None and param_id in resolved_inputs:
                view[param_name] = resolved_inputs[param_id]
            elif param_name in resolved_inputs:
                view[param_name] = resolved_inputs[param_name]
            else:
                view[param_name] = None
            continue

        if param_id is None:
            continue

        param_id_str = str(param_id)
        if _is_uuid_like(param_id_str):
            continue
        if param_id in resolved_inputs:
            view[param_id_str] = resolved_inputs[param_id]

    if view:
        return view

    return {str(k): v for k, v in (resolved_inputs or {}).items() if not _is_uuid_like(str(k))}


class AgentExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "agent"

    def validate(self, node: "AgentNode") -> ValidationResult:
        errors: List[str] = []
        agent_id = str(getattr(node, "agentId", "") or "").strip()
        model_id = str(getattr(node, "modelId", "") or "").strip()
        if not agent_id:
            errors.append("agentId is required")
        if not model_id:
            errors.append("modelId is required")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "AgentNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        inputs_view: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)
            inputs_view = _build_inputs_view(node, inputs)

            agent_id = str(getattr(node, "agentId", "") or "").strip()
            model_id = str(getattr(node, "modelId", "") or "").strip()
            if not agent_id:
                raise ValueError(i18n_t("errors.agentid_is_required"))
            if not model_id:
                raise ValueError(i18n_t("errors.modelid_is_required"))

            instruction = context.resolve_value(getattr(node, "instruction", None))
            ctx_text = context.resolve_value(getattr(node, "contextText", None))
            query_text = context.resolve_value(getattr(node, "queryText", None))

            max_iters_raw = context.resolve_value(getattr(node, "maxIterations", 3))
            max_iters = _to_int(max_iters_raw, 3)
            max_iters = max(1, min(max_iters, 50))

            # Support both object access and dict access for skills
            raw_skills = getattr(node, "skills", None)
            if raw_skills is None and isinstance(node, dict):
                raw_skills = node.get("skills")
            raw_skills = raw_skills or []
            skills = [s for s in (_skill_to_dict(x) for x in raw_skills) if s]
            
            if skills:
                print(f"DEBUG: Agent {agent_id} has {len(skills)} skills: {[s.get('objId') for s in skills]}")

            has_agent_provider = (
                context.get_resource("agent_provider")
                or context.get_resource("agentProvider")
                or context.get_resource("agent")
            ) is not None

            payload_base = {
                "agentId": agent_id,
                "modelId": model_id,
                "inputs": dict(inputs_view),
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
            }

            if has_agent_provider:
                payload = {
                    **payload_base,
                    "instruction": "" if instruction is None else str(instruction),
                    "contextText": "" if ctx_text is None else str(ctx_text),
                    "queryText": "" if query_text is None else str(query_text),
                    "skills": skills,
                    "maxIterations": max_iters,
                }
                resp = await call_agent_provider(context, payload)
                result = {
                    "content": _norm_content(resp),
                    "raw": resp,
                    "usage": resp.get("usage"),
                    "model": resp.get("model") or model_id,
                    "iterations": resp.get("iterations") or resp.get("iteration"),
                    "steps": resp.get("steps"),
                    "timeUsedMs": int((time.time() - start) * 1000),
                }
                out = self.build_outputs(node, result)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=out,
                    inputs={
                        **inputs_view,
                        "agentId": agent_id,
                        "modelId": model_id,
                        "instruction": instruction,
                        "contextText": ctx_text,
                        "queryText": query_text,
                        "skills": skills,
                        "maxIterations": max_iters,
                    },
                )

            messages: List[Dict[str, Any]] = []
            if instruction:
                messages.append({"role": "system", "content": str(instruction)})
            elif skills:
                # Add default system prompt if skills are available but no instruction
                messages.append({
                    "role": "system", 
                    "content": "You are a helpful assistant. You have access to the provided tools. Please use them when appropriate to answer the user's request."
                })
            
            if ctx_text:
                messages.append({"role": "system", "content": str(ctx_text)})
            if query_text:
                messages.append({"role": "user", "content": str(query_text)})

            steps: List[Dict[str, Any]] = []
            final_content = ""
            raw_resp: Any = None
            usage: Any = None
            used_model = model_id

            for i in range(max_iters):
                user_prompt = _messages_to_user_prompt(messages)
                if not user_prompt:
                    user_prompt = "" if query_text is None else str(query_text)
                payload = {
                    **payload_base,
                    "iteration": i + 1,
                    "messages": messages,
                    "skills": skills,
                    "sysPrompt": "" if instruction is None else str(instruction),
                    "contextText": "" if ctx_text is None else str(ctx_text),
                    "userPrompt": user_prompt,
                }

                resp = await call_llm_provider(context, payload)
                raw_resp = resp
                used_model = resp.get("model") or used_model
                usage = resp.get("usage") or usage

                content = _norm_content(resp)
                tool_calls = _extract_tool_calls(resp)

                step: Dict[str, Any] = {
                    "iteration": i + 1,
                    "content": content,
                    "toolCalls": tool_calls,
                    "raw": resp,
                }
                steps.append(step)

                if resp.get("final") is True or not tool_calls:
                    final_content = content
                    break

                tool_results = await _execute_tool_calls(
                    context=context,
                    tool_calls=tool_calls,
                    skills=skills,
                    payload_base={
                        **payload_base,
                        "iteration": i + 1,
                    },
                )

                messages.append({"role": "assistant", "content": content, "tool_calls": tool_calls})
                for idx, r in enumerate(tool_results or []):
                    tool_call_id = None
                    if isinstance(r, dict):
                        tool_call_id = r.get("toolCallId") or r.get("tool_call_id")
                    if tool_call_id is None and isinstance(tool_calls, list) and idx < len(tool_calls):
                        tc = tool_calls[idx]
                        if isinstance(tc, dict):
                            tool_call_id = tc.get("id")
                    messages.append(
                        {
                            "role": "tool",
                            "content": "" if r is None else str(r.get("content") if isinstance(r, dict) else r),
                            "tool_call_id": "" if tool_call_id is None else str(tool_call_id),
                        }
                    )

            result = {
                "content": final_content,
                "raw": raw_resp,
                "usage": usage,
                "model": used_model,
                "iterations": len(steps),
                "steps": steps,
                "timeUsedMs": int((time.time() - start) * 1000),
            }

            out = self.build_outputs(node, result)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=out,
                inputs={
                    **inputs_view,
                    "agentId": agent_id,
                    "modelId": model_id,
                    "instruction": instruction,
                    "contextText": ctx_text,
                    "queryText": query_text,
                    "skills": skills,
                    "maxIterations": max_iters,
                },
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs_view or inputs)

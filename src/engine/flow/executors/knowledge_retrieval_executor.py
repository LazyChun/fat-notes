from __future__ import annotations

import asyncio
import time
from typing import Any, Dict, List, Optional, Protocol, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import KnowledgeRetrievalNode


class KnowledgeRetrievalProvider(Protocol):
    async def search(
        self,
        knowledge_base_ids: List[str],
        query_text: str,
        top_k: int = 5,
    ) -> Dict[str, Any]: ...


def _to_int(value: Any, default: int = 0) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return int(value)
    try:
        return int(value)
    except Exception:
        return default


def _norm_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    return str(value)


def _norm_kb_ids(values: Any) -> List[str]:
    if values is None:
        return []
    if isinstance(values, (list, tuple)):
        raw = list(values)
    else:
        raw = [values]
    out: List[str] = []
    for v in raw:
        s = str(v).strip() if v is not None else ""
        if s:
            out.append(s)
    return out


def _pick_passages(resp: Any) -> List[Dict[str, Any]]:
    if resp is None:
        return []
    if isinstance(resp, list):
        return [x for x in resp if isinstance(x, dict)]
    if not isinstance(resp, dict):
        return []
    for k in ("passages", "items", "data", "results"):
        v = resp.get(k)
        if isinstance(v, list):
            return [x for x in v if isinstance(x, dict)]
        if isinstance(v, dict):
            return [v]
    return []


def _build_content(passages: List[Dict[str, Any]]) -> str:
    chunks: List[str] = []
    for p in passages:
        text = _norm_str(p.get("text") or p.get("content") or p.get("passage") or p.get("chunk") or "")
        body = text.strip()
        if body:
            chunks.append(body)
    return "\n\n".join(chunks).strip()


async def call_knowledge_retrieval_provider(
    context: ExecutionContext,
    knowledge_base_ids: List[str],
    query_text: str,
    top_k: int,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    provider = (
        context.get_resource("knowledge_retrieval_provider")
        or context.get_resource("knowledgeRetrievalProvider")
        or context.get_resource("knowledge_provider")
        or context.get_resource("knowledgeProvider")
        or context.get_resource("knowledge")
    )
    if provider is None:
        from services.knowledgeBaseService.knowledgeBaseService import (
            search_knowledge_base_passages,
        )

        return search_knowledge_base_passages(
            knowledge_base_ids=knowledge_base_ids,
            query_text=query_text,
            top_k=top_k,
        )

    search_fn = getattr(provider, "search", None)
    if callable(search_fn):
        res = search_fn(knowledge_base_ids, query_text, top_k=top_k)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"passages": _pick_passages(res), "raw": res}

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"passages": _pick_passages(res), "raw": res}

    for method_name in ("call", "invoke", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"passages": _pick_passages(res), "raw": res}

    raise RuntimeError(i18n_t("errors.knowledge_retrieval_provider_must_be_callable_or"))


class KnowledgeRetrievalExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "knowledgeRetrieval"

    def validate(self, node: "KnowledgeRetrievalNode") -> ValidationResult:
        return ValidationResult(valid=True)

    async def execute(self, node: "KnowledgeRetrievalNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)

            knowledge_base_ids_raw = getattr(node, "knowledgeBaseIds", None)
            knowledge_base_ids = _norm_kb_ids(knowledge_base_ids_raw)
            knowledge_base_ids = [context.resolve_value(x) for x in knowledge_base_ids]
            knowledge_base_ids = _norm_kb_ids(knowledge_base_ids)

            query_raw = getattr(node, "queryText", None)
            resolved_query = context.resolve_value(query_raw)
            query_text = "" if resolved_query is None else _norm_str(resolved_query).strip()

            if not knowledge_base_ids:
                result = {
                    "passages": [],
                    "content": "",
                    "raw": {"provider": None, "items": []},
                    "time_used(ms)": int((time.time() - start) * 1000),
                }
                out = self.build_outputs(node, result)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=out,
                    inputs={
                        **inputs,
                        "knowledgeBaseIds": knowledge_base_ids,
                        "queryText": query_text,
                    },
                )

            top_k = 5
            payload = {
                "knowledgeBaseIds": knowledge_base_ids,
                "queryText": query_text,
                "topK": top_k,
                "inputs": dict(inputs),
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
            }

            resp = await call_knowledge_retrieval_provider(
                context=context,
                knowledge_base_ids=knowledge_base_ids,
                query_text=query_text,
                top_k=top_k,
                payload=payload,
            )

            passages = _pick_passages(resp)
            content = resp.get("content")
            if content is None:
                content = _build_content(passages)
            content = "" if content is None else _norm_str(content)

            result = {
                "passages": passages,
                "content": content,
                "raw": resp,
                "time_used(ms)": int((time.time() - start) * 1000),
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
                    **inputs,
                    "knowledgeBaseIds": knowledge_base_ids,
                    "queryText": query_text,
                    "topK": top_k,
                },
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

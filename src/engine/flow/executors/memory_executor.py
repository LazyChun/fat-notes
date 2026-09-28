from __future__ import annotations

import asyncio
import json
import os
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Protocol, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Node


class MemoryProvider(Protocol):
    async def write(self, memory_id: str, text: str, payload: Dict[str, Any]) -> Dict[str, Any]: ...

    async def read(
        self, memory_id: str, query_texts: List[str], payload: Dict[str, Any]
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


def _to_float(value: Any, default: float = 0.0) -> float:
    if value is None:
        return default
    if isinstance(value, bool):
        return float(int(value))
    try:
        return float(value)
    except Exception:
        return default


def _inputs_by_name(node: Any, resolved_inputs: Dict[str, Any]) -> Dict[str, Any]:
    inputs_by_name: Dict[str, Any] = {}
    in_params = getattr(node, "inParams", None) or []
    for param in in_params:
        param_id = getattr(param, "id", None)
        param_name = getattr(param, "name", None)
        if param_name is None:
            continue
        key = str(param_name).strip()
        if not key:
            continue

        if param_id is not None and param_id in resolved_inputs:
            inputs_by_name[key] = resolved_inputs[param_id]
            continue

        if key in resolved_inputs:
            inputs_by_name[key] = resolved_inputs[key]

    return inputs_by_name


def _norm_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    try:
        return str(value)
    except Exception:
        return ""


def _norm_memory_text(value: Any) -> str:
    v = _norm_str(value)
    if not v:
        return ""
    v = v.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in v.split("\n")]
    return "\n".join(lines).strip()


def _split_markdown_memory_segments(full: str) -> List[str]:
    if not full:
        return []
    # 如果全文以 ## 开头，说明第一段就是内容段，不是 prefix
    # 为了统一处理，在前面拼个 \n，这样 split('\n## ') 就能切出来了
    full_to_split = full
    if full.startswith("## "):
        full_to_split = "\n" + full

    parts = full_to_split.split("\n## ")
    segments: List[str] = []
    for i, part in enumerate(parts):
        if i == 0:
            continue
        segments.append(("## " + part).strip())
    return segments


def _extract_markdown_prefix(full: str) -> str:
    if not full:
        return ""
    if full.startswith("## "):
        return ""
    return full.split("\n## ")[0].rstrip("\n")


def _compose_markdown_memory(prefix: str, segments: List[str]) -> str:
    prefix = (prefix or "").rstrip("\n")
    segments = [s.strip() for s in (segments or []) if s and str(s).strip()]
    content = "\n\n".join(segments)
    if prefix and content:
        out = prefix + "\n\n" + content
    elif prefix:
        out = prefix
    else:
        out = content
    if out and not out.endswith("\n"):
        out += "\n"
    return out


def _extract_segment_body(segment: str) -> str:
    if not segment:
        return ""
    if segment.startswith("## "):
        segment = segment[3:]
    lines = segment.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    if not lines:
        return ""
    blank_index: Optional[int] = None
    for idx, line in enumerate(lines):
        if line.strip() == "":
            blank_index = idx
            break
    if blank_index is None:
        return ""
    body_lines = lines[blank_index + 1 :]
    body = "\n".join(body_lines)
    return _norm_memory_text(body)


def _extract_markdown_memory_contents(full: str) -> List[str]:
    return [_extract_segment_body(s) for s in _split_markdown_memory_segments(full)]


def _iso_now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _safe_json(obj: Any) -> Any:
    try:
        json.dumps(obj, ensure_ascii=False)
        return obj
    except Exception:
        return _norm_str(obj)


def _maybe_parse_json_list(value: Any) -> List[Any]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    if isinstance(value, tuple):
        return list(value)
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                return parsed
        except Exception:
            return [raw]
    return [value]


def _extract_query_text(item: Any) -> str:
    if item is None:
        return ""
    if isinstance(item, str):
        return item
    if isinstance(item, dict):
        v = item.get("value")
        if v is None:
            v = item.get("text")
        return _norm_str(v)
    v = getattr(item, "value", None)
    if v is not None:
        return _norm_str(v)
    v = getattr(item, "text", None)
    if v is not None:
        return _norm_str(v)
    return _norm_str(item)


def _flatten_memory_results(results: Any, top_k: int, match_threshold: float) -> List[Dict[str, Any]]:
    if not isinstance(results, list) or not results:
        return []

    items: List[Dict[str, Any]] = []

    looks_like_query_group = True
    for r in results:
        if not isinstance(r, dict) or "matches" not in r:
            looks_like_query_group = False
            break

    if looks_like_query_group:
        for r in results:
            matches = r.get("matches")
            if not isinstance(matches, list):
                continue
            for m in matches:
                if isinstance(m, dict):
                    text = _norm_str(m.get("text")).strip()
                    if not text:
                        continue
                    score_f = _to_float(m.get("score"), 1.0)
                    if score_f < match_threshold:
                        continue
                    items.append({"text": text, "score": score_f})
                else:
                    text = _norm_str(m).strip()
                    if text:
                        items.append({"text": text, "score": 1.0})
    else:
        for r in results:
            if isinstance(r, dict):
                text = _norm_str(r.get("text")).strip()
                if not text:
                    continue
                score_f = _to_float(r.get("score"), 1.0)
                if score_f < match_threshold:
                    continue
                items.append({"text": text, "score": score_f})
            else:
                text = _norm_str(r).strip()
                if text:
                    items.append({"text": text, "score": 1.0})

    uniq: List[Dict[str, Any]] = []
    seen = set()
    for it in items:
        t = it.get("text") or ""
        if t in seen:
            continue
        seen.add(t)
        uniq.append(it)
        if len(uniq) >= max(1, min(top_k, 200)):
            break
    return uniq


def _load_ai_memories_conf() -> List[Dict[str, Any]]:
    try:
        from services import configService, fileService

        path = configService.get_ai_conf_path()
        try:
            conf = fileService.read_json_to_dict(path)
        except FileNotFoundError:
            conf = {}
        except Exception:
            conf = {}
        memories = conf.get("memories")
        if isinstance(memories, list):
            return [m for m in memories if isinstance(m, dict)]
        return []
    except Exception:
        return []


def _resolve_storage_info(memory_id: str) -> Dict[str, Any]:
    mid = str(memory_id or "").strip()
    memories = _load_ai_memories_conf()
    item = next((m for m in memories if str(m.get("id") or "").strip() == mid), None)
    storage_type = str((item or {}).get("storageType") or "").strip() or "markdown"
    storage_path = str((item or {}).get("storagePath") or "").strip()
    if not storage_path:
        try:
            from services import configService

            root = configService.get_memories_path()
            storage_path = os.path.join(root, mid) if mid else root
        except Exception:
            storage_path = os.path.join("memories", mid) if mid else "memories"
    storage_path = os.path.normpath(storage_path)
    return {
        "memoryId": mid,
        "storageType": storage_type,
        "storagePath": storage_path,
        "meta": item or None,
    }


class DefaultMarkdownMemoryProvider:
    def __init__(self) -> None:
        pass

    def _file_path(self, storage_path: str) -> str:
        return os.path.join(storage_path, "memory.md")

    async def write(self, memory_id: str, text: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        info = _resolve_storage_info(memory_id)
        storage_path = str(info.get("storagePath") or "")
        os.makedirs(storage_path, exist_ok=True)
        fp = self._file_path(storage_path)
        now = _iso_now()
        content_raw = _norm_str(text).strip()
        content_norm = _norm_memory_text(content_raw)
        new_segment = f"## {now}\n\n{content_raw}\n"

        if os.path.exists(fp):
            try:
                with open(fp, "r", encoding="utf-8") as f:
                    full = f.read()
                prefix = _extract_markdown_prefix(full)
                segments = _split_markdown_memory_segments(full)

                hit_index: Optional[int] = None
                if content_norm:
                    for idx, seg in enumerate(segments):
                        if _extract_segment_body(seg) == content_norm:
                            hit_index = idx
                            break

                if hit_index is not None:
                    segments.pop(hit_index)
                    segments.insert(0, new_segment)
                    next_full = _compose_markdown_memory(prefix, segments)
                    with open(fp, "w", encoding="utf-8") as f:
                        f.write(next_full)
                    return {
                        "ok": True,
                        "deduped": True,
                        "memoryId": info.get("memoryId"),
                        "storagePath": storage_path,
                        "storageType": info.get("storageType"),
                        "filePath": fp,
                        "bytes": len(next_full.encode("utf-8")) - len(full.encode("utf-8")),
                    }

                segments.insert(0, new_segment)
                next_full = _compose_markdown_memory(prefix, segments)
                with open(fp, "w", encoding="utf-8") as f:
                    f.write(next_full)
                return {
                    "ok": True,
                    "deduped": False,
                    "memoryId": info.get("memoryId"),
                    "storagePath": storage_path,
                    "storageType": info.get("storageType"),
                    "filePath": fp,
                    "bytes": len(next_full.encode("utf-8")) - len(full.encode("utf-8")),
                }
            except Exception:
                pass

        next_full = _compose_markdown_memory("", [new_segment])
        with open(fp, "w", encoding="utf-8") as f:
            f.write(next_full)
        return {
            "ok": True,
            "deduped": False,
            "memoryId": info.get("memoryId"),
            "storagePath": storage_path,
            "storageType": info.get("storageType"),
            "filePath": fp,
            "bytes": len(next_full.encode("utf-8")),
        }

    async def read(
        self, memory_id: str, query_texts: List[str], payload: Dict[str, Any]
    ) -> Dict[str, Any]:
        info = _resolve_storage_info(memory_id)
        storage_path = str(info.get("storagePath") or "")
        fp = self._file_path(storage_path)
        top_k_raw = None
        if isinstance(payload, dict):
            top_k_raw = payload.get("topK")
        top_k = _to_int(top_k_raw, 10)
        top_k = max(1, min(top_k, 200))
        if not os.path.exists(fp):
            return {
                "results": [],
                "content": "",
                "raw": {
                    "storageType": info.get("storageType"),
                    "storagePath": storage_path,
                    "filePath": fp,
                    "exists": False,
                    "topK": top_k,
                    "meta": info.get("meta"),
                },
            }

        with open(fp, "r", encoding="utf-8") as f:
            full = f.read()

        segments = _split_markdown_memory_segments(full)

        queries = [str(q).strip() for q in (query_texts or []) if str(q).strip()]
        results: List[Dict[str, Any]] = []
        matched_texts: List[str] = []

        if not queries:
            head_segs = segments[:top_k] if segments else []
            for t in head_segs:
                matched_texts.append(t)
            if head_segs:
                results.append(
                    {
                        "query": "",
                        "matches": [{"text": t, "score": 1.0} for t in head_segs],
                    }
                )
        else:
            try:
                import jieba
            except ImportError:
                jieba = None

            for q in queries:
                q_hits: List[Dict[str, Any]] = []
                q_norm = q.lower()
                q_tokens = set()
                if jieba:
                    q_tokens = set(jieba.cut(q_norm))
                else:
                    # fallback to char tokens
                    q_tokens = set(list(q_norm))
                
                # remove empty tokens
                q_tokens = {t for t in q_tokens if t.strip()}
                
                for s in segments:
                    s_norm = s.lower()
                    if q_norm in s_norm:
                        # Exact substring match -> 1.0
                        q_hits.append({"text": s, "score": 1.0})
                        continue
                    
                    if not q_tokens:
                        continue
                        
                    # Token overlap match
                    s_tokens = set()
                    if jieba:
                        s_tokens = set(jieba.cut(s_norm))
                    else:
                        s_tokens = set(list(s_norm))
                    
                    matched = q_tokens.intersection(s_tokens)
                    if matched:
                        score = len(matched) / len(q_tokens)
                        # Slightly penalty for non-exact match to prioritize substring match
                        score = score * 0.99
                        if score > 0.01:
                            q_hits.append({"text": s, "score": score})
                
                # Sort by score desc
                q_hits.sort(key=lambda x: x["score"], reverse=True)
                top_hits = q_hits[:top_k]
                
                if top_hits:
                    matched_texts.extend([h["text"] for h in top_hits])
                results.append({"query": q, "matches": top_hits})

        unique_texts: List[str] = []
        seen = set()
        for t in matched_texts:
            if t in seen:
                continue
            seen.add(t)
            unique_texts.append(t)
        content = "\n\n---\n\n".join(unique_texts[:top_k])
        raw = {
            "storageType": info.get("storageType"),
            "storagePath": storage_path,
            "filePath": fp,
            "exists": True,
            "topK": top_k,
            "meta": info.get("meta"),
            "size": len(full),
            "preview": full[:20000],
        }
        return {"results": results, "content": content, "raw": raw}


async def _call_memory_provider_write(
    context: ExecutionContext, memory_id: str, text: str, payload: Dict[str, Any]
) -> Dict[str, Any]:
    provider = (
        context.get_resource("memory_provider")
        or context.get_resource("memoryProvider")
        or context.get_resource("memory")
    )

    if provider is None:
        provider = DefaultMarkdownMemoryProvider()

    write_fn = getattr(provider, "write", None)
    if callable(write_fn):
        res = write_fn(memory_id, text, payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    for method_name in ("call", "invoke", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    raise RuntimeError(i18n_t("errors.memory_provider_must_be_callable_or_implement_wr"))


async def _call_memory_provider_read(
    context: ExecutionContext, memory_id: str, query_texts: List[str], payload: Dict[str, Any]
) -> Dict[str, Any]:
    provider = (
        context.get_resource("memory_provider")
        or context.get_resource("memoryProvider")
        or context.get_resource("memory")
    )

    if provider is None:
        provider = DefaultMarkdownMemoryProvider()

    read_fn = getattr(provider, "read", None) or getattr(provider, "search", None)
    if callable(read_fn):
        res = read_fn(memory_id, query_texts, payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    if callable(provider):
        res = provider(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    for method_name in ("call", "invoke", "run"):
        fn = getattr(provider, method_name, None)
        if fn is None:
            continue
        res = fn(payload)
        if asyncio.iscoroutine(res):
            res = await res
        if isinstance(res, dict):
            return res
        return {"raw": _safe_json(res)}

    raise RuntimeError(i18n_t("errors.memory_provider_must_be_callable_or_implement_re"))


class MemoryWriteExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "memoryWrite"

    def validate(self, node: "Node") -> ValidationResult:
        return ValidationResult(valid=True)

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)
            inputs_view = _inputs_by_name(node, inputs)

            memory_id = _norm_str(context.resolve_value(getattr(node, "memoryId", None))).strip()
            if not memory_id:
                memory_id = _norm_str(inputs.get("memoryId") or "").strip()

            write_text_val = context.resolve_value(getattr(node, "writeText", None))
            if write_text_val is None:
                write_text_val = inputs.get("writeText")
            write_text = ""
            if write_text_val is None:
                write_text = ""
            elif isinstance(write_text_val, (dict, list)):
                write_text = json.dumps(write_text_val, ensure_ascii=False)
            else:
                write_text = _norm_str(write_text_val)

            inputs_view.update({"memoryId": memory_id, "writeText": write_text})

            if not memory_id:
                result = {
                    "ok": False,
                    "memoryId": "",
                    "storagePath": "",
                    "raw": {"error": "memoryId is empty"},
                    "timeUsedMs": int((time.time() - start) * 1000),
                }
                out = self.build_outputs(node, result)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=out,
                    inputs=dict(inputs_view),
                )

            payload = {
                "memoryId": memory_id,
                "writeText": write_text,
                "inputs": dict(inputs_view),
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
            }

            resp = await _call_memory_provider_write(
                context=context, memory_id=memory_id, text=write_text, payload=payload
            )
            storage_path = _norm_str(resp.get("storagePath") or resp.get("path") or "").strip()

            result = {
                "ok": bool(resp.get("ok", True)),
                "memoryId": memory_id,
                "storagePath": storage_path,
                "raw": resp,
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
                inputs=dict(inputs_view),
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)


class MemoryReadExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "memoryRead"

    def validate(self, node: "Node") -> ValidationResult:
        return ValidationResult(valid=True)

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)
            inputs_view = _inputs_by_name(node, inputs)

            memory_id = _norm_str(context.resolve_value(getattr(node, "memoryId", None))).strip()
            if not memory_id:
                memory_id = _norm_str(inputs.get("memoryId") or "").strip()

            top_k_raw = context.resolve_value(getattr(node, "topK", 10))
            top_k = _to_int(top_k_raw, 10)
            top_k = max(1, min(top_k, 200))

            match_threshold_raw = context.resolve_value(getattr(node, "matchThreshold", None))
            if match_threshold_raw is None:
                match_threshold_raw = inputs.get("matchThreshold")
            match_threshold = _to_float(match_threshold_raw, 0.5)
            match_threshold = max(0.0, min(match_threshold, 1.0))

            query_texts_val = context.resolve_value(getattr(node, "queryTexts", None))
            if query_texts_val is None:
                query_texts_val = inputs.get("queryTexts")

            query_items = _maybe_parse_json_list(query_texts_val)
            query_texts: List[str] = []
            for q in query_items:
                qv = _extract_query_text(q)
                qs = _norm_str(context.resolve_value(qv)).strip()
                if qs:
                    query_texts.append(qs)

            inputs_view.update(
                {
                    "memoryId": memory_id,
                    "queryTexts": query_texts,
                    "topK": top_k,
                    "matchThreshold": match_threshold,
                }
            )

            if not memory_id:
                result = {
                    "results": [],
                    "content": "",
                    "raw": {"error": "memoryId is empty", "topK": top_k},
                    "timeUsedMs": int((time.time() - start) * 1000),
                }
                out = self.build_outputs(node, result)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=out,
                    inputs=dict(inputs_view),
                )

            payload = {
                "memoryId": memory_id,
                "queryTexts": query_texts,
                "topK": top_k,
                "matchThreshold": match_threshold,
                "inputs": dict(inputs_view),
                "nodeId": getattr(node, "id", None),
                "sessionId": getattr(context, "session_id", None),
            }

            resp = await _call_memory_provider_read(
                context=context, memory_id=memory_id, query_texts=query_texts, payload=payload
            )

            results = resp.get("results")
            if not isinstance(results, list):
                results = []
            results = _flatten_memory_results(results, top_k, match_threshold)
            content = resp.get("content")
            if content is None:
                content = resp.get("text") or ""
            content = _norm_str(content)

            raw = resp.get("raw")
            if raw is None:
                raw = resp

            result = {
                "results": results,
                "content": content,
                "raw": raw,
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
                inputs=dict(inputs_view),
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

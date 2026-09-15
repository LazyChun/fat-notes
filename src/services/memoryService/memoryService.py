# 记忆service

import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from utils import id as idUtils

memoryApp = APIRouter()


def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_memories_root_path() -> str:
    return configService.get_memories_path()


def normalize_memory_item(item: Dict[str, Any]) -> Dict[str, Any]:
    n = dict(item or {})

    storage_type = str(n.get("storageType") or "").strip() or "markdown"
    n["storageType"] = storage_type

    memory_type = str(n.get("type") or "").strip() or "long"
    n["type"] = memory_type

    storage_path = str(n.get("storagePath") or "").strip()
    if not storage_path:
        memory_id = str(n.get("id") or "").strip()
        if memory_id:
            storage_path = os.path.join(_get_memories_root_path(), memory_id)
        else:
            storage_path = _get_memories_root_path()
    n["storagePath"] = os.path.normpath(storage_path)

    expiration = n.get("expiration")
    if expiration is not None:
        try:
            n["expiration"] = int(expiration)
        except Exception:
            n.pop("expiration", None)

    expiration_unit = n.get("expirationUnit")
    if expiration_unit is not None:
        n["expirationUnit"] = str(expiration_unit)

    return n


def _normalize_ai_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}
    ocrs = conf.get("ocrs")
    models = conf.get("models")
    knowledge_bases = conf.get("knowledgeBases")
    memories = conf.get("memories")
    conf["ocrs"] = ocrs if isinstance(ocrs, list) else []
    conf["models"] = models if isinstance(models, list) else []
    conf["knowledgeBases"] = (
        knowledge_bases if isinstance(knowledge_bases, list) else []
    )
    conf["memories"] = memories if isinstance(memories, list) else []
    return conf


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_ai_conf(_read_ai_conf_raw())
    conf["memories"] = [
        normalize_memory_item(m) for m in conf.get("memories", []) if isinstance(m, dict)
    ]
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _normalize_ai_conf(conf)
    conf["memories"] = [
        normalize_memory_item(m) for m in conf.get("memories", []) if isinstance(m, dict)
    ]
    _write_ai_conf(conf)


@memoryApp.post("/addMemory", response_model=Resp)
def add_memory(input: Ai.MemoryItem):
    conf = _load_conf()
    memories: List[Dict[str, Any]] = conf.get("memories", [])

    if any(m.get("id") == input.id for m in memories):
        return Resp.fail("记忆已存在")

    provided_storage_path = str(getattr(input, "storagePath", "") or "").strip()
    item = normalize_memory_item(input.model_dump())
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()
        if not provided_storage_path:
            item["storagePath"] = normalize_memory_item({"id": item["id"]}).get(
                "storagePath"
            )

    now = iso_now()
    item["createdAt"] = item.get("createdAt") or now
    item["updatedAt"] = now

    parent = os.path.dirname(str(item.get("storagePath") or ""))
    if parent:
        os.makedirs(parent, exist_ok=True)

    memories.append(item)
    conf["memories"] = memories
    _save_conf(conf)
    return Resp.ok(item)


@memoryApp.post("/editMemory", response_model=Resp)
def edit_memory(input: Ai.MemoryItem):
    conf = _load_conf()
    memories: List[Dict[str, Any]] = conf.get("memories", [])

    item = next((m for m in memories if m.get("id") == input.id), None)
    if not item:
        return Resp.fail("记忆不存在")

    next_item = normalize_memory_item(input.model_dump())
    next_item["createdAt"] = item.get("createdAt") or next_item.get("createdAt") or iso_now()
    next_item["updatedAt"] = iso_now()

    for k, v in next_item.items():
        item[k] = v

    conf["memories"] = memories
    _save_conf(conf)
    return Resp.ok(item)


@memoryApp.post("/deleteMemory", response_model=Resp)
def delete_memory(input: Ai.IdInput):
    conf = _load_conf()
    memories: List[Dict[str, Any]] = conf.get("memories", [])
    existed = next((m for m in memories if m.get("id") == input.id), None)
    if not existed:
        return Resp.fail("记忆不存在")
    memories = [m for m in memories if m.get("id") != input.id]
    conf["memories"] = memories
    _save_conf(conf)
    return Resp.ok()


@memoryApp.post("/reorderMemories", response_model=Resp)
def reorder_memories(input: Ai.IdListInput):
    conf = _load_conf()
    memories: List[Dict[str, Any]] = conf.get("memories", [])
    id_map = {m.get("id"): m for m in memories}
    new_items: List[Dict[str, Any]] = []
    for id in input.ids:
        if id in id_map:
            new_items.append(id_map[id])
            del id_map[id]
    for m in memories:
        if m.get("id") in id_map:
            new_items.append(m)
    conf["memories"] = new_items
    _save_conf(conf)
    return Resp.ok()


@memoryApp.get("/getMemories", response_model=Resp)
def get_memories():
    conf = _load_conf()
    return Resp.ok(conf.get("memories", []))

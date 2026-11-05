"""卡片配置说明的查询与插件注册。

内置说明来自 builtinBlockConfigDocs。
插件在前端 registerBlockType 时带上 configDoc，由宿主同步到这里。
同 type 时，后注册的插件说明覆盖内置说明。
"""

import copy
from typing import Any, Dict, List, Optional

from .builtinBlockConfigDocs import BUILTIN_BLOCK_CONFIG_DOCS

_DETAIL_LIMIT = 3

# pluginId -> type -> doc
_plugin_docs: Dict[str, Dict[str, Dict[str, Any]]] = {}

_USAGE = (
    "创建卡片时：卡片类型用 type，位置用 layout（可再加 x、y），"
    "请求参数用 reqParams 的 example，属性用 options 的 example，"
    "公共配置用 commonOptions 的 example。所属文件ID 用当前选中并激活的文件 id。"
    "没有数据源时请求参数保持 queries 空数组。"
    "不要用终端读本地文件，也不要到别的插件工具目录里猜格式。"
)


def _catalog_item(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "type": doc.get("type"),
        "title": doc.get("title"),
        "summary": doc.get("summary"),
        "category": doc.get("category") or "",
        "source": doc.get("source") or "",
    }


def _attach_create_example(doc: Dict[str, Any]) -> Dict[str, Any]:
    out = copy.deepcopy(doc)
    sections = {
        str(section.get("key") or ""): section
        for section in (out.get("sections") or [])
        if isinstance(section, dict)
    }
    layout = out.get("layout") if isinstance(out.get("layout"), dict) else {}
    req = sections.get("reqParams") or {}
    options = sections.get("options") or {}
    common = sections.get("commonOptions") or {}
    out["createExample"] = {
        "type": out.get("type"),
        "title": out.get("title") or "",
        "showTitle": True,
        "layout": {
            "x": 0,
            "y": 0,
            "w": layout.get("w") if layout.get("w") is not None else 8,
            "h": layout.get("h") if layout.get("h") is not None else 16,
        },
        "reqParams": req.get("example") if isinstance(req.get("example"), dict) else {"queries": []},
        "options": options.get("example") if isinstance(options.get("example"), dict) else {},
        "commonOptions": common.get("example") if isinstance(common.get("example"), dict) else {},
    }
    return out


def _all_docs() -> List[Dict[str, Any]]:
    merged: Dict[str, Dict[str, Any]] = {}
    for doc in BUILTIN_BLOCK_CONFIG_DOCS:
        type_id = str(doc.get("type") or "").strip()
        if type_id:
            merged[type_id] = doc
    for docs in _plugin_docs.values():
        for type_id, doc in docs.items():
            if type_id:
                merged[type_id] = doc
    return list(merged.values())


def _haystack(doc: Dict[str, Any]) -> str:
    parts: List[str] = [
        str(doc.get("type") or ""),
        str(doc.get("title") or ""),
        str(doc.get("summary") or ""),
        str(doc.get("category") or ""),
    ]
    keywords = doc.get("keywords")
    if isinstance(keywords, list):
        parts.extend(str(item) for item in keywords)
    return " ".join(parts).lower()


def _normalize_plugin_doc(raw: Any, plugin_id: str) -> Optional[Dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    type_id = str(raw.get("type") or "").strip()
    title = str(raw.get("title") or "").strip()
    if not type_id or not title:
        return None
    doc = copy.deepcopy(raw)
    doc["type"] = type_id
    doc["title"] = title
    doc["summary"] = str(doc.get("summary") or "").strip()
    doc["source"] = plugin_id or str(doc.get("source") or "plugin")
    keywords = doc.get("keywords")
    if not isinstance(keywords, list):
        doc["keywords"] = []
    sections = doc.get("sections")
    if not isinstance(sections, list):
        doc["sections"] = []
    return doc


def replace_plugin_config_docs(plugin_id: str, docs: Any) -> Dict[str, Any]:
    """用该插件当前仍注册着的说明整体替换旧说明。插件卸载时传空列表。"""
    owner = str(plugin_id or "").strip()
    if not owner:
        return {"updated": 0, "error": "pluginId is required"}
    next_docs: Dict[str, Dict[str, Any]] = {}
    if isinstance(docs, list):
        for raw in docs:
            doc = _normalize_plugin_doc(raw, owner)
            if doc:
                next_docs[str(doc["type"])] = doc
    if next_docs:
        _plugin_docs[owner] = next_docs
    else:
        _plugin_docs.pop(owner, None)
    return {"pluginId": owner, "updated": len(next_docs)}


def query_config_docs(type_id: str = "", keyword: str = "") -> Dict[str, Any]:
    docs = _all_docs()
    wanted_type = str(type_id or "").strip()
    wanted_keyword = str(keyword or "").strip().lower()

    if wanted_type:
        exact = [doc for doc in docs if str(doc.get("type") or "") == wanted_type]
        matched = exact or [
            doc for doc in docs if wanted_type.lower() in str(doc.get("type") or "").lower()
        ]
        return _detail_or_catalog(matched, wanted_type)

    if wanted_keyword:
        matched = [doc for doc in docs if wanted_keyword in _haystack(doc)]
        return _detail_or_catalog(matched, wanted_keyword)

    return {
        "mode": "catalog",
        "usage": _USAGE,
        "hint": "未指定卡片。下面是目录。要某一张的完整格式时，再传卡片类型或关键词，例如关键词填趋势图。",
        "total": len(docs),
        "cards": [_catalog_item(doc) for doc in docs],
    }


def _detail_or_catalog(matched: List[Dict[str, Any]], query: str) -> Dict[str, Any]:
    if not matched:
        return {
            "mode": "empty",
            "usage": _USAGE,
            "query": query,
            "hint": "没有找到这个卡片。不传参数可以先看目录。插件卡片需要插件已经激活并注册了配置说明。",
            "cards": [],
        }
    if len(matched) <= _DETAIL_LIMIT:
        return {
            "mode": "detail",
            "usage": _USAGE,
            "total": len(matched),
            "docs": [_attach_create_example(doc) for doc in matched],
        }
    return {
        "mode": "catalog",
        "usage": _USAGE,
        "hint": "匹配到多张卡片。请用返回的 type 再查一次，拿到完整配置。",
        "total": len(matched),
        "cards": [_catalog_item(doc) for doc in matched],
    }

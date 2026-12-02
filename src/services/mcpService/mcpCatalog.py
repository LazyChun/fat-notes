"""把已启用的 MCP 工具整理成可对外发现的目录。

只暴露 id、名称、说明和入参，不包含 pyFunc 源码、请求地址和请求头。
"""

from typing import Any, Dict, List, Optional

_SKIP_TAGS = {"system", "fat-notes"}
_VAR_REF = "$[varRef]&"


def tool_category(tool: Dict[str, Any]) -> str:
    """用标签里的领域名做分类；没有领域标签时退回工具类型。"""
    tags = _text_tags(tool.get("tags"))
    if "fat-notes" in tags:
        index = tags.index("fat-notes")
        if index + 1 < len(tags):
            return tags[index + 1]
    for tag in tags:
        if tag not in _SKIP_TAGS:
            return tag
    tool_type = str(tool.get("type") or "").strip()
    return tool_type or "custom"


def list_categories(tools: Any) -> List[Dict[str, Any]]:
    """按分类汇总已启用工具的 id。"""
    grouped: Dict[str, List[str]] = {}
    order: List[str] = []
    for item in enabled_public_tools(tools):
        category = item["category"]
        if category not in grouped:
            grouped[category] = []
            order.append(category)
        grouped[category].append(item["id"])
    return [
        {"category": category, "count": len(grouped[category]), "tools": grouped[category]}
        for category in order
    ]


def list_tools(
    tools: Any, category: Optional[str] = None, keyword: Optional[str] = None
) -> List[Dict[str, Any]]:
    """返回某一分类或关键词命中的工具说明。未知分类抛出 ValueError。"""
    public = enabled_public_tools(tools)
    known: List[str] = []
    seen = set()
    for item in public:
        if item["category"] not in seen:
            seen.add(item["category"])
            known.append(item["category"])

    selected = public
    category_text = str(category or "").strip()
    if category_text:
        if category_text not in seen:
            known_text = ", ".join(known) if known else "(none)"
            raise ValueError(f"unknown category: {category_text}. known: {known_text}")
        selected = [item for item in public if item["category"] == category_text]

    keyword_text = str(keyword or "").strip().lower()
    if keyword_text:
        selected = [item for item in selected if _matches(item, keyword_text)]
    return selected


def enabled_public_tools(tools: Any) -> List[Dict[str, Any]]:
    """已启用工具的公开说明。"""
    if not isinstance(tools, list):
        return []
    result: List[Dict[str, Any]] = []
    for tool in tools:
        if not isinstance(tool, dict) or tool.get("enable") is False:
            continue
        tool_id = str(tool.get("id") or "").strip()
        if not tool_id:
            continue
        result.append(public_tool(tool))
    return result


def public_tool(tool: Dict[str, Any]) -> Dict[str, Any]:
    """单条工具的公开说明。name 是展示名，params.name 是调用时的字段名。"""
    return {
        "id": str(tool.get("id") or "").strip(),
        "name": str(tool.get("name") or "").strip(),
        "description": "" if tool.get("description") is None else str(tool.get("description")),
        "type": str(tool.get("type") or "").strip(),
        "category": tool_category(tool),
        "params": _public_params(tool.get("conf")),
    }


def _public_params(conf: Any) -> List[Dict[str, Any]]:
    if not isinstance(conf, dict):
        return []
    raw_params = conf.get("inParams")
    if not isinstance(raw_params, list):
        return []
    params: List[Dict[str, Any]] = []
    for item in raw_params:
        if not isinstance(item, dict):
            continue
        name = str(item.get("id") or "").strip()
        if not name:
            continue
        param: Dict[str, Any] = {
            "name": name,
            "label": str(item.get("name") or name).strip() or name,
            "dataType": str(item.get("dataType") or "string").strip() or "string",
            "required": item.get("required") is True,
        }
        description = item.get("description")
        if description is not None and str(description).strip():
            param["description"] = str(description).strip()
        default = _param_default(item.get("value"))
        if default is not None:
            param["default"] = default
        params.append(param)
    return params


def _param_default(value: Any) -> Any:
    if value is None or value == "" or value == _VAR_REF:
        return None
    if isinstance(value, bool) or isinstance(value, (int, float, str)):
        if isinstance(value, str) and len(value) > 200:
            return None
        return value
    return None


def _text_tags(value: Any) -> List[str]:
    if not isinstance(value, list):
        return []
    tags: List[str] = []
    for item in value:
        text = str(item or "").strip()
        if text:
            tags.append(text)
    return tags


def _matches(item: Dict[str, Any], keyword: str) -> bool:
    parts = [
        item.get("id"),
        item.get("name"),
        item.get("description"),
        item.get("category"),
        item.get("type"),
    ]
    for param in item.get("params") or []:
        if not isinstance(param, dict):
            continue
        parts.extend([param.get("name"), param.get("label"), param.get("description")])
    blob = " ".join("" if part is None else str(part) for part in parts).lower()
    return keyword in blob

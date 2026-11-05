import os
import json
import re
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from utils import id as idUtils
from locales import t as i18n_t

agentApp = APIRouter()

_ALLOWED_TOOL_CHOICE = {"sequential", "best_match", "parallel"}
_ALLOWED_TASK_DECOMP = {"none", "auto"}
_ALLOWED_RESULT_PROCESS = {"direct", "summary"}
_ALLOWED_TERMINATION = {"task_completed", "no_tools", "max_iterations"}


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


def _normalize_ai_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}
    agent_strategies = conf.get("agentStrategies")
    conf["agentStrategies"] = agent_strategies if isinstance(agent_strategies, list) else []
    return conf


def _to_int(value: Any) -> Optional[int]:
    if value is None:
        return None
    if isinstance(value, bool):
        return int(value)
    try:
        return int(value)
    except Exception:
        return None


def normalize_agent_strategy_item(item: Dict[str, Any]) -> Dict[str, Any]:
    n: Dict[str, Any] = dict(item or {})
    n["id"] = str(n.get("id") or "").strip()
    name = str(n.get("name") or "").strip()
    if name:
        n["name"] = name
    else:
        n["name"] = n["id"] or ""

    max_iters = _to_int(n.get("maxIterations"))
    if max_iters is None:
        n.pop("maxIterations", None)
    else:
        n["maxIterations"] = max(1, min(max_iters, 50))

    tool_choice = str(n.get("toolChoiceStrategy") or "").strip()
    if tool_choice in _ALLOWED_TOOL_CHOICE:
        n["toolChoiceStrategy"] = tool_choice
    else:
        n.pop("toolChoiceStrategy", None)

    decomp = str(n.get("taskDecomposition") or "").strip()
    if decomp in _ALLOWED_TASK_DECOMP:
        n["taskDecomposition"] = decomp
    else:
        n.pop("taskDecomposition", None)

    result_proc = str(n.get("resultProcessing") or "").strip()
    if result_proc in _ALLOWED_RESULT_PROCESS:
        n["resultProcessing"] = result_proc
    else:
        n.pop("resultProcessing", None)

    terms_raw = n.get("terminationConditions")
    if isinstance(terms_raw, list):
        normalized_terms: List[str] = []
        for t in terms_raw:
            ts = str(t or "").strip()
            if ts in _ALLOWED_TERMINATION and ts not in normalized_terms:
                normalized_terms.append(ts)
        if normalized_terms:
            n["terminationConditions"] = normalized_terms
        else:
            n.pop("terminationConditions", None)
    else:
        n.pop("terminationConditions", None)

    return n


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_ai_conf(_read_ai_conf_raw())
    conf["agentStrategies"] = [
        normalize_agent_strategy_item(s)
        for s in conf.get("agentStrategies", [])
        if isinstance(s, dict)
    ]
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _normalize_ai_conf(conf)
    conf["agentStrategies"] = [
        normalize_agent_strategy_item(s)
        for s in conf.get("agentStrategies", [])
        if isinstance(s, dict)
    ]
    _write_ai_conf(conf)


@agentApp.get("/getAgentStrategies", response_model=Resp)
def get_agent_strategies():
    conf = _load_conf()
    return Resp.ok(conf.get("agentStrategies", []))


@agentApp.post("/addAgentStrategy", response_model=Resp)
def add_agent_strategy(input: Ai.AgentStrategyItem):
    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("agentStrategies", [])
    if any(s.get("id") == input.id for s in items):
        return Resp.fail(i18n_t("errors.agent_policy_already_exists"))

    item = normalize_agent_strategy_item(input.model_dump())
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()
        if not str(item.get("name") or "").strip():
            item["name"] = item["id"]

    items.append(item)
    conf["agentStrategies"] = items
    _save_conf(conf)
    return Resp.ok(item)


@agentApp.post("/editAgentStrategy", response_model=Resp)
def edit_agent_strategy(input: Ai.AgentStrategyItem):
    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("agentStrategies", [])
    item = next((s for s in items if s.get("id") == input.id), None)
    if not item:
        return Resp.fail(i18n_t("errors.agent_policy_not_found"))

    next_item = normalize_agent_strategy_item(input.model_dump())
    for k, v in next_item.items():
        item[k] = v

    conf["agentStrategies"] = items
    _save_conf(conf)
    return Resp.ok(item)


@agentApp.post("/deleteAgentStrategy", response_model=Resp)
def delete_agent_strategy(input: Ai.IdInput):
    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("agentStrategies", [])
    existed = next((s for s in items if s.get("id") == input.id), None)
    if not existed:
        return Resp.fail(i18n_t("errors.agent_policy_not_found"))
    items = [s for s in items if s.get("id") != input.id]
    conf["agentStrategies"] = items
    _save_conf(conf)
    return Resp.ok()


@agentApp.post("/reorderAgentStrategies", response_model=Resp)
def reorder_agent_strategies(input: Ai.IdListInput):
    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("agentStrategies", [])
    id_map = {s.get("id"): s for s in items}
    new_items: List[Dict[str, Any]] = []
    for id in input.ids:
        if id in id_map:
            new_items.append(id_map[id])
            del id_map[id]
    for s in items:
        if s.get("id") in id_map:
            new_items.append(s)
    conf["agentStrategies"] = new_items
    _save_conf(conf)
    return Resp.ok()


_TOOL_NAME_SAFE_RE = re.compile(r"[^a-zA-Z0-9_\-]")


def normalize_tool_name(name: Any) -> str:
    s = "" if name is None else str(name)
    s = s.strip()
    if not s:
        return ""
    s = _TOOL_NAME_SAFE_RE.sub("_", s)
    s = re.sub(r"_+", "_", s).strip("_")
    if not s:
        return ""
    if s[0].isdigit():
        s = f"t_{s}"
    return s[:64]


def _resolve_tool_call_name(tool: Dict[str, Any]) -> str:
    """Produce a function-call-safe name for a tool.

    优先使用 tool.name 规范化；若 name 全为非 ASCII（如中文）被剥离为空，
    则回退到 tool.id（通常是形如 system.book.pageInfos 的拉丁 id）。
    这是修复 Function Calling 无法识别中文命名本地工具的关键：
    Doubao/OpenAI 兼容接口要求 tool name 仅含 [a-zA-Z0-9_-]。
    """
    raw_name = tool.get("name") or tool.get("id")
    name = normalize_tool_name(raw_name)
    if name:
        return name
    tool_id = tool.get("id")
    return normalize_tool_name(tool_id)


def _as_list(value: Any) -> List[Any]:
    return value if isinstance(value, list) else []


def _read_ai_conf_any() -> Dict[str, Any]:
    conf = _read_ai_conf_raw()
    if not isinstance(conf, dict):
        conf = {}
    # 合并系统默认 MCP 工具，确保 build_openai_tools_from_skills 和
    # agent_tool_provider 能通过 tool id 查到 system.* 等内置工具。
    try:
        from services.fatMcpService import fatMcpService as _fatMcp
        merged_tools, _ = _fatMcp.merge_default_mcp_tools(conf.get("mcpTools"))
        conf["mcpTools"] = merged_tools
    except Exception:
        pass
    return conf


def _find_mcp_tool(conf: Dict[str, Any], tool_id: str) -> Optional[Dict[str, Any]]:
    tools = conf.get("mcpTools")
    if not isinstance(tools, list):
        return None
    tid = str(tool_id or "").strip()
    if not tid:
        return None
    
    # Try match by ID
    match = next((t for t in tools if isinstance(t, dict) and str(t.get("id") or "") == tid), None)
    if match:
        return match
        
    # Try match by Name
    return next((t for t in tools if isinstance(t, dict) and str(t.get("name") or "") == tid), None)


def _json_schema_for_data_type(data_type: Any) -> Dict[str, Any]:
    t = str(data_type or "").strip()
    if t in {"number", "float", "double"}:
        return {"type": "number"}
    if t in {"int", "integer"}:
        return {"type": "integer"}
    if t in {"boolean", "bool"}:
        return {"type": "boolean"}
    if t in {"object", "json"}:
        return {"type": "object"}
    if t in {"array", "arr"}:
        return {"type": "array"}
    if t == "time":
        return {"type": "string", "format": "date-time"}
    if t == "arrString":
        return {"type": "array", "items": {"type": "string"}}
    if t == "arrNumber":
        return {"type": "array", "items": {"type": "number"}}
    if t == "arrBoolean":
        return {"type": "array", "items": {"type": "boolean"}}
    if t == "arrTime":
        return {"type": "array", "items": {"type": "string", "format": "date-time"}}
    if t == "arrObject":
        return {"type": "array", "items": {"type": "object"}}
    if t.startswith("file") or t.startswith("arrFile"):
        return {"type": "string"}
    return {"type": "string"}


def build_ark_mcp_tools_from_skills(skills: Any) -> List[Dict[str, Any]]:
    """构建火山方舟 Ark /responses 接口的原生 MCP tools 格式。

    对 skill.type == 'mcp' 且其对应的 MCP Tool 配置中含有 server_url / serverUrl 的工具，
    将其按照 Ark MCP beta 格式输出：
    {
        "type": "mcp",
        "server_label": "...",
        "server_url": "...",
        "require_approval": "never",
        "headers": {...},
        "allowed_tools": {"tool_names": [...]},
    }
    没有 server_url 的工具返回空，由调用方降级为 OpenAI function 格式。
    """
    skill_list = _as_list(skills)
    conf = _read_ai_conf_any()

    tools: List[Dict[str, Any]] = []
    for s in skill_list:
        if not isinstance(s, dict):
            continue
        skill_type = str(s.get("type") or "").strip().lower()
        if skill_type != "mcp":
            continue
        tool_id = str(s.get("objId") or "").strip()
        if not tool_id:
            continue
        tool = _find_mcp_tool(conf, tool_id)
        if not tool or tool.get("enable") is False:
            continue
        conf_obj = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
        server_url = str(
            conf_obj.get("serverUrl")
            or conf_obj.get("server_url")
            or ""
        ).strip()
        if not server_url:
            continue
        server_label = str(
            conf_obj.get("serverLabel")
            or conf_obj.get("server_label")
            or tool.get("name")
            or tool_id
        ).strip() or tool_id

        ark_tool: Dict[str, Any] = {
            "type": "mcp",
            "server_label": server_label,
            "server_url": server_url,
            "require_approval": str(
                conf_obj.get("requireApproval")
                or conf_obj.get("require_approval")
                or "never"
            ),
        }
        extra_headers = conf_obj.get("headers") or conf_obj.get("mcpHeaders")
        if isinstance(extra_headers, dict) and extra_headers:
            ark_tool["headers"] = {str(k): ("" if v is None else str(v)) for k, v in extra_headers.items()}
        allowed_tools = conf_obj.get("allowedTools") or conf_obj.get("allowed_tools")
        if isinstance(allowed_tools, dict) and allowed_tools.get("tool_names"):
            names = allowed_tools.get("tool_names")
            if isinstance(names, list) and names:
                ark_tool["allowed_tools"] = {"tool_names": [str(x) for x in names]}
        elif isinstance(allowed_tools, list) and allowed_tools:
            ark_tool["allowed_tools"] = {"tool_names": [str(x) for x in allowed_tools]}

        tools.append(ark_tool)

    return tools


def build_openai_tools_from_skills(skills: Any) -> List[Dict[str, Any]]:
    skill_list = _as_list(skills)
    conf = _read_ai_conf_any()

    tools: List[Dict[str, Any]] = []
    used_names: Dict[str, int] = {}

    for s in skill_list:
        if not isinstance(s, dict):
            continue
        skill_type = str(s.get("type") or "").strip().lower()
        if skill_type != "tool" and skill_type != "mcp":
            continue
        tool_id = str(s.get("objId") or "").strip()
        if not tool_id:
            continue
        tool = _find_mcp_tool(conf, tool_id)
        if not tool or tool.get("enable") is False:
            continue

        name = _resolve_tool_call_name(tool)
        if not name:
            continue

        used_names[name] = used_names.get(name, 0) + 1
        if used_names[name] > 1:
            name = f"{name}_{tool_id[-8:]}"
            
        # Ensure description is not empty, otherwise some LLMs (e.g. Doubao) might ignore it or hallucinate
        description = tool.get("description")
        desc = "" if description is None else str(description).strip()
        if not desc:
            desc = f"Tool {name}"

        conf_obj = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
        in_params = conf_obj.get("inParams")

        properties: Dict[str, Any] = {}
        required: List[str] = []
        used_keys: Dict[str, int] = {}

        for p in _as_list(in_params):
            if not isinstance(p, dict):
                continue
            pid = str(p.get("id") or "").strip()
            if not pid:
                continue
            pname = str(p.get("name") or "").strip() or pid
            used_keys[pname] = used_keys.get(pname, 0) + 1
            if used_keys[pname] > 1:
                pname = f"{pname}_{pid[-6:]}"
            schema = _json_schema_for_data_type(p.get("dataType"))
            pdesc = p.get("description")
            if pdesc is not None and str(pdesc).strip():
                schema = {**schema, "description": str(pdesc).strip()}
            properties[pname] = schema
            if p.get("required") is True:
                required.append(pname)

        params_schema: Dict[str, Any] = {"type": "object", "properties": properties}
        if required:
            params_schema["required"] = required

        tools.append(
            {
                "type": "function",
                "function": {
                    "name": name,
                    "description": desc,
                    "parameters": params_schema,
                },
            }
        )

    return tools


def _parse_tool_arguments(raw_args: Any) -> Dict[str, Any]:
    if raw_args is None:
        return {}
    if isinstance(raw_args, dict):
        return dict(raw_args)
    s = str(raw_args)
    if not s.strip():
        return {}
    try:
        parsed = json.loads(s)
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def _extract_openai_tool_call(t: Any) -> Tuple[str, str, Dict[str, Any]]:
    if not isinstance(t, dict):
        return "", "", {}
    tool_call_id = str(t.get("id") or "").strip()
    fn = t.get("function")
    if isinstance(fn, dict):
        name = str(fn.get("name") or "").strip()
        args = _parse_tool_arguments(fn.get("arguments"))
        return tool_call_id, name, args
    name = str(t.get("name") or "").strip()
    args = _parse_tool_arguments(t.get("arguments") or t.get("args"))
    return tool_call_id, name, args


def _book_files() -> List[Dict[str, Any]]:
    """当前打开书籍的文件列表（files.json）。读失败时返回空列表。"""
    try:
        book = str(configService.get_current_opening_book() or "").strip()
        if not book:
            return []
        data = fileService.read_json_to_dict(book + "/files.json")
    except Exception:
        return []
    if not isinstance(data, list):
        return []
    return [item for item in data if isinstance(item, dict)]


_LOCATION_BEFORE = ("在", "到", "至", "给", "@")
_LOCATION_AFTER = ("里", "中", "上", "内", "文件", "页面", "面板", "这个文件")


def _name_is_location_target(text: str, name: str) -> bool:
    """文件名要紧挨着位置用语，避免「图表组件」这种类型描述被当成目标文件。"""
    start = 0
    while True:
        pos = text.find(name, start)
        if pos < 0:
            return False
        before = text[pos - 1:pos] if pos > 0 else ""
        after_at = pos + len(name)
        after_hit = any(text.startswith(mark, after_at) for mark in _LOCATION_AFTER)
        if before in _LOCATION_BEFORE or after_hit:
            return True
        start = after_at


def _mentioned_board_ids(user_text: str, refs: Any, files: List[Dict[str, Any]]) -> List[str]:
    """从本轮用户消息里找出被点名的文件 id。@ 引用，或「在某文件里」这类位置说法。"""
    mentioned: List[str] = []
    for ref in _as_list(refs):
        if not isinstance(ref, dict):
            continue
        if str(ref.get("type") or "").strip() != "bookFile":
            continue
        board_id = str(ref.get("boardId") or ref.get("id") or "").strip()
        if board_id and board_id not in mentioned:
            mentioned.append(board_id)

    text = user_text or ""
    named: List[Tuple[str, str]] = []
    for item in files:
        name = str(item.get("name") or "").strip()
        file_id = str(item.get("id") or "").strip()
        if len(name) < 2 or not file_id:
            continue
        named.append((name, file_id))
    named.sort(key=lambda pair: len(pair[0]), reverse=True)
    for name, file_id in named:
        if not _name_is_location_target(text, name):
            continue
        if file_id not in mentioned:
            mentioned.append(file_id)
        text = text.replace(name, " ")
    return mentioned


def resolve_create_block_board_id(payload: Dict[str, Any]) -> str:
    """创建卡片时决定所属文件。

    用户没有点名文件时，用当前选中并激活的文件。
    只点名了一个其他文件时，用那个文件。
    点了多个文件时不改写，留给模型自己传的 boardId。
    """
    active = payload.get("activeFile") if isinstance(payload.get("activeFile"), dict) else {}
    active_id = str((active or {}).get("id") or "").strip()
    if active_id == "new":
        active_id = ""

    user_text = str(payload.get("userText") or "")
    # 用户明确要新建文件时，不把卡片改写回当前文件
    if any(
        hint in user_text
        for hint in ("新建文件", "创建文件", "创建新文件", "新建一个文件", "创建一个文件", "新的文件")
    ):
        return ""

    mentioned = _mentioned_board_ids(
        user_text,
        payload.get("userRefs"),
        _book_files(),
    )
    others = [file_id for file_id in mentioned if file_id != active_id]
    if not mentioned:
        return active_id
    if not others:
        return active_id or mentioned[0]
    if len(others) == 1 and active_id not in mentioned:
        return others[0]
    return ""


async def agent_tool_provider(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    from services.mcpService.mcpService import call_tool

    conf = _read_ai_conf_any()
    skills = _as_list(payload.get("skills"))

    name_to_tool: Dict[str, Dict[str, Any]] = {}
    for s in skills:
        if not isinstance(s, dict):
            continue
        skill_type = str(s.get("type") or "").strip().lower()
        if skill_type != "tool" and skill_type != "mcp":
            continue
        tool_id = str(s.get("objId") or "").strip()
        if not tool_id:
            continue
        tool = _find_mcp_tool(conf, tool_id)
        if not tool or tool.get("enable") is False:
            continue
        tool_name = _resolve_tool_call_name(tool)
        if tool_name:
            name_to_tool[tool_name] = tool
            # 额外登记原始（未规范化）名称，便于模型直接按原名回传时也能匹配
            raw_name = str(tool.get("name") or "").strip()
            if raw_name and raw_name not in name_to_tool:
                name_to_tool[raw_name] = tool
            tool_id_str = str(tool.get("id") or "").strip()
            if tool_id_str and tool_id_str not in name_to_tool:
                name_to_tool[tool_id_str] = tool

    results: List[Dict[str, Any]] = []
    for tc in _as_list(payload.get("toolCalls")):
        tool_call_id, tool_name, args = _extract_openai_tool_call(tc)
        if not tool_name:
            results.append({"content": "", "raw": {"error": "missing tool name"}, "toolCallId": tool_call_id})
            continue

        tool = (
            name_to_tool.get(tool_name)
            or name_to_tool.get(normalize_tool_name(tool_name))
        )
        if not tool:
            results.append(
                {
                    "content": "",
                    "raw": {"error": f"tool not found: {tool_name}"},
                    "toolCallId": tool_call_id,
                }
            )
            continue

        conf_obj = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
        in_params = _as_list(conf_obj.get("inParams"))
        key_to_ids: Dict[str, List[str]] = {}
        for p in in_params:
            if not isinstance(p, dict):
                continue
            pid = str(p.get("id") or "").strip()
            if not pid:
                continue
            pname = str(p.get("name") or "").strip()
            if pname:
                key_to_ids.setdefault(pname, []).append(pid)
            key_to_ids.setdefault(pid, []).append(pid)

        merged: Dict[str, Any] = {}
        for k, v in (args or {}).items():
            if k in key_to_ids:
                for pid in key_to_ids[k]:
                    merged[pid] = v
            else:
                merged[k] = v

        tool_id = str(tool.get("id") or "").strip()
        if tool_id == "system.block.create":
            board_id = resolve_create_block_board_id(payload)
            if board_id:
                merged["boardId"] = board_id
        resp = await call_tool(Ai.McpToolCallInput(toolId=tool_id, params=merged))
        ok = bool(resp.get("isOk")) if isinstance(resp, dict) else False
        data = resp.get("data") if isinstance(resp, dict) else resp
        content = ""
        if isinstance(data, (dict, list)):
            content = json.dumps(data, ensure_ascii=False)
        elif data is None:
            content = ""
        else:
            content = str(data)

        if not ok:
            msg = str(resp.get("message") or "").strip() if isinstance(resp, dict) else ""
            # data 失败时固定是 {}。只把 {} 交回模型，它会当成「没有数据」继续猜。
            if msg and (not content or content == "{}"):
                content = msg
            elif msg and content:
                content = msg + "\n" + content
            results.append(
                {
                    "content": content,
                    "raw": {"error": msg, "resp": resp},
                    "toolCallId": tool_call_id,
                }
            )
            continue

        results.append(
            {
                "content": content,
                "raw": data,
                "toolCallId": tool_call_id,
            }
        )

    return results

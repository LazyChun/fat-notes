import asyncio
import base64
import inspect
import json
import mimetypes
import os
import shutil
import subprocess
import sys
from typing import Any, Dict, List, Optional, Tuple

import requests
from fastapi import APIRouter
from pydantic import BaseModel

from c_types import Ai, Flow
from d_types import Resp
from engine.BlockFlowEngine import BlockFlowEngine
from services import configService, fileService
from services.fatMcpService import fatMcpService
from services.mcpService.mcpCatalog import list_categories, list_tools
from services.flowService.flowService import _load_flow_by_id
from services.llmService.llmService import llm_provider
from services.agentService.agentService import agent_tool_provider
from utils import id as idUtils
from utils.apiSecurity import install_requests_local_api_auth, prepare_local_api_request

# 插件 pyFunc 在本进程里用 requests 回调宿主 API，这里统一补上令牌。 - By AICode
install_requests_local_api_auth()
from locales import t as i18n_t

mcpApp = APIRouter()


def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _get_mcp_tools_path() -> str:
    return configService.get_mcp_tools_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _normalize_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}
    mcp_tools = conf.get("mcpTools")
    merged_tools, _ = fatMcpService.merge_default_mcp_tools(mcp_tools)
    conf["mcpTools"] = merged_tools
    return conf


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_conf(_read_ai_conf_raw())
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _normalize_conf(conf)
    _write_ai_conf(conf)


def _ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def _safe_rel_path(rel_path: str) -> str:
    raw = str(rel_path or "").strip()
    raw = raw.replace("\\", "/")
    while raw.startswith("/"):
        raw = raw[1:]
    raw = os.path.normpath(raw)
    if raw in (".", ""):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    if os.path.isabs(raw):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    if ":" in raw:
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    parts = raw.split(os.sep)
    if any(p in ("..", "") for p in parts):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    return raw


def _safe_join(root: str, rel_path: str) -> str:
    safe_rel = _safe_rel_path(rel_path)
    root_abs = os.path.abspath(root)
    target = os.path.abspath(os.path.join(root_abs, safe_rel))
    if os.path.commonpath([root_abs, target]) != root_abs:
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    return target


def _open_path(target_path: str) -> None:
    if sys.platform == "win32":
        os.startfile(target_path)
    elif sys.platform == "darwin":
        subprocess.call(["open", target_path])
    else:
        subprocess.call(["xdg-open", target_path])


class ToolEnsureDirInput(BaseModel):
    id: str
    relPath: str
    open: Optional[bool] = False


class ToolEnsureFileInput(BaseModel):
    id: str
    relPath: str
    content: Optional[str] = None
    overwrite: Optional[bool] = False
    open: Optional[bool] = False


class ToolRelPathInput(BaseModel):
    id: str
    relPath: str


class ToolWriteFileInput(BaseModel):
    id: str
    relPath: str
    content: str


class ToolDeletePathInput(BaseModel):
    id: str
    relPath: str


class ToolRenamePathInput(BaseModel):
    id: str
    oldRelPath: str
    newRelPath: str


class McpCatalogInput(BaseModel):
    category: Optional[str] = None
    keyword: Optional[str] = None


def _list_dir_tree(root: str, rel: str = "") -> List[Dict[str, Any]]:
    base = root if not rel else os.path.join(root, rel)
    try:
        entries = list(os.scandir(base))
    except FileNotFoundError:
        return []

    dirs: List[os.DirEntry] = []
    files: List[os.DirEntry] = []
    for e in entries:
        if e.name.startswith("."):
            continue
        try:
            if e.is_dir(follow_symlinks=False):
                dirs.append(e)
            else:
                files.append(e)
        except Exception:
            continue

    def _key(e: os.DirEntry) -> str:
        return e.name.lower()

    dirs.sort(key=_key)
    files.sort(key=_key)

    nodes: List[Dict[str, Any]] = []
    for e in dirs:
        child_rel = os.path.normpath(os.path.join(rel, e.name)) if rel else e.name
        nodes.append(
            {
                "name": e.name,
                "relPath": child_rel.replace("\\", "/"),
                "isDir": True,
                "children": _list_dir_tree(root, child_rel),
            }
        )
    for e in files:
        child_rel = os.path.normpath(os.path.join(rel, e.name)) if rel else e.name
        nodes.append(
            {
                "name": e.name,
                "relPath": child_rel.replace("\\", "/"),
                "isDir": False,
            }
        )
    return nodes


def _resolve_tool_root(tool_id: str) -> str:
    root = _get_mcp_tools_path()
    _ensure_dir(root)
    tool_root = os.path.normpath(os.path.join(root, str(tool_id or "").strip()))
    _ensure_dir(tool_root)
    return tool_root


def _to_bool(value: Any) -> Optional[bool]:
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    s = str(value).strip().lower()
    if s in {"1", "true", "yes", "y", "on"}:
        return True
    if s in {"0", "false", "no", "n", "off"}:
        return False
    return None


def _cast_param_value(value: Any, data_type: str) -> Any:
    if value is None:
        return None
    t = (data_type or "").strip().lower()
    if t in {"string", "str"}:
        return str(value)
    if t in {"number", "int", "float"}:
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return value
        s = str(value).strip()
        try:
            if "." in s:
                return float(s)
            return int(s)
        except Exception:
            return value
    if t in {"boolean", "bool"}:
        b = _to_bool(value)
        return b if b is not None else value
    if t in {"object", "json", "dict"}:
        if isinstance(value, (dict, list)):
            return value
        s = str(value).strip()
        if not s:
            return {}
        try:
            return json.loads(s)
        except Exception:
            return value
    if t in {"arrstring", "arr_string", "arraystring"}:
        if isinstance(value, list):
            return [str(x) for x in value]
        s = str(value).strip()
        if not s:
            return []
        try:
            v = json.loads(s)
            if isinstance(v, list):
                return [str(x) for x in v]
        except Exception:
            pass
        return [x.strip() for x in s.split(",") if x.strip()]
    return value


def _is_builtin_mcp_tool(item: Dict[str, Any]) -> bool:
    if not isinstance(item, dict):
        return False
    if item.get("isSystem") is True:
        return True
    return item.get("editable") is False


def _build_inputs_from_in_params(in_params: Any) -> Dict[str, Any]:
    if not isinstance(in_params, list):
        return {}
    inputs: Dict[str, Any] = {}
    for p in in_params:
        if not isinstance(p, dict):
            continue
        pid = str(p.get("id") or "").strip()
        if not pid:
            continue
        raw_value = p.get("value")
        if raw_value == "$[varRef]&":
            continue
        inputs[pid] = _cast_param_value(raw_value, str(p.get("dataType") or ""))
    return inputs


@mcpApp.post("/addTool", response_model=Resp)
def add_tool(input: Ai.McpToolItem):
    conf = _load_conf()
    tools: List[Dict[str, Any]] = conf.get("mcpTools", [])

    if any(t.get("id") == input.id for t in tools):
        return Resp.fail(i18n_t("errors.tool_already_exists"))

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()
    tools.append(item)
    conf["mcpTools"] = tools
    _save_conf(conf)
    return Resp.ok(item)


@mcpApp.post("/editTool", response_model=Resp)
def edit_tool(input: Ai.McpToolItem):
    conf = _load_conf()
    tools: List[Dict[str, Any]] = conf.get("mcpTools", [])
    item = next((t for t in tools if t.get("id") == input.id), None)
    if not item:
        return Resp.fail(i18n_t("errors.tool_not_found"))
    if _is_builtin_mcp_tool(item):
        return Resp.fail(i18n_t("errors.built_in_tools_cannot_be_edited"))

    next_item = input.model_dump()
    for k, v in next_item.items():
        item[k] = v
    conf["mcpTools"] = tools
    _save_conf(conf)
    return Resp.ok(item)


@mcpApp.post("/deleteTool", response_model=Resp)
def delete_tool(input: Ai.IdInput):
    conf = _load_conf()
    tools: List[Dict[str, Any]] = conf.get("mcpTools", [])
    existed = next((t for t in tools if t.get("id") == input.id), None)
    if not existed:
        return Resp.fail(i18n_t("errors.tool_not_found"))
    if _is_builtin_mcp_tool(existed):
        return Resp.fail(i18n_t("errors.built_in_tools_cannot_be_deleted"))
    conf["mcpTools"] = [t for t in tools if t.get("id") != input.id]
    _save_conf(conf)
    return Resp.ok()


@mcpApp.post("/reorderTools", response_model=Resp)
def reorder_tools(input: Ai.IdListInput):
    conf = _load_conf()
    tools: List[Dict[str, Any]] = conf.get("mcpTools", [])
    id_map = {t.get("id"): t for t in tools}
    new_tools = []
    for tid in input.ids:
        if tid in id_map:
            new_tools.append(id_map[tid])
            del id_map[tid]
    for t in tools:
        if t.get("id") in id_map:
            new_tools.append(t)
    conf["mcpTools"] = new_tools
    _save_conf(conf)
    return Resp.ok()


@mcpApp.post("/openToolFolder", response_model=Resp)
def open_tool_folder(input: Ai.IdInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    _open_path(tool_root)
    return Resp.ok({"path": tool_root})


@mcpApp.post("/ensureToolDir", response_model=Resp)
def ensure_tool_dir(input: ToolEnsureDirInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    _ensure_dir(target)
    if input.open:
        _open_path(target)
    return Resp.ok({"path": target})


@mcpApp.post("/ensureToolFile", response_model=Resp)
def ensure_tool_file(input: ToolEnsureFileInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))

    parent = os.path.dirname(target)
    if parent:
        _ensure_dir(parent)

    existed = os.path.exists(target)
    if (not existed) or bool(input.overwrite):
        data = input.content if input.content is not None else ""
        try:
            with open(target, "w", encoding="utf-8") as f:
                f.write(str(data))
        except Exception:
            return Resp.fail(i18n_t("errors.write_failed"))

    if input.open:
        try:
            _open_path(target)
        except Exception:
            return Resp.fail(i18n_t("errors.failed_to_open"))
    return Resp.ok({"path": target, "existed": existed})


@mcpApp.post("/listToolFs", response_model=Resp)
def list_tool_fs(input: Ai.IdInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    nodes = _list_dir_tree(tool_root)
    return Resp.ok({"root": tool_root, "nodes": nodes})


@mcpApp.post("/readToolFile", response_model=Resp)
def read_tool_file(input: ToolRelPathInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target) or os.path.isdir(target):
        return Resp.fail(i18n_t("errors.file_not_found"))

    mime_type, _ = mimetypes.guess_type(target)
    is_image = mime_type and mime_type.startswith("image")
    try:
        if is_image:
            with open(target, "rb") as f:
                raw_b64 = base64.b64encode(f.read()).decode("utf-8")
                content = f"data:{mime_type};base64,{raw_b64}"
        else:
            with open(target, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
    except Exception:
        return Resp.fail(i18n_t("errors.read_failed"))
    return Resp.ok({"relPath": input.relPath, "content": content})


@mcpApp.post("/writeToolFile", response_model=Resp)
def write_tool_file(input: ToolWriteFileInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    parent = os.path.dirname(target)
    if parent:
        _ensure_dir(parent)
    try:
        with open(target, "w", encoding="utf-8") as f:
            f.write(str(input.content))
    except Exception:
        return Resp.fail(i18n_t("errors.write_failed"))
    return Resp.ok({"relPath": input.relPath})


@mcpApp.post("/deleteToolPath", response_model=Resp)
def delete_tool_path(input: ToolDeletePathInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target):
        return Resp.ok()
    try:
        if os.path.isdir(target):
            shutil.rmtree(target)
        else:
            os.remove(target)
    except Exception:
        return Resp.fail(i18n_t("errors.delete_failed"))
    return Resp.ok()


@mcpApp.post("/renameToolPath", response_model=Resp)
def rename_tool_path(input: ToolRenamePathInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        src = _safe_join(tool_root, input.oldRelPath)
        dst = _safe_join(tool_root, input.newRelPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(src):
        return Resp.fail(i18n_t("errors.path_not_found"))
    if os.path.exists(dst):
        return Resp.fail(i18n_t("errors.target_already_exists"))
    parent = os.path.dirname(dst)
    if parent:
        _ensure_dir(parent)
    try:
        os.rename(src, dst)
    except Exception:
        return Resp.fail(i18n_t("errors.rename_failed"))
    return Resp.ok({"oldRelPath": input.oldRelPath, "newRelPath": input.newRelPath})


@mcpApp.post("/openToolPathInExplorer", response_model=Resp)
def open_tool_path_in_explorer(input: ToolRelPathInput):
    tid = str(input.id or "").strip()
    if not tid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    tool_root = _resolve_tool_root(tid)
    try:
        target = _safe_join(tool_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target):
        return Resp.fail(i18n_t("errors.path_not_found"))
    _open_path(target)
    return Resp.ok()


def _pick_tool(conf: Dict[str, Any], tool_id: str) -> Optional[Dict[str, Any]]:
    tools = conf.get("mcpTools", [])
    if not isinstance(tools, list):
        return None
    tid = str(tool_id or "").strip()
    if not tid:
        return None
    by_id = next((t for t in tools if isinstance(t, dict) and t.get("id") == tid), None)
    if by_id:
        return by_id
    return next(
        (t for t in tools if isinstance(t, dict) and str(t.get("name") or "").strip() == tid),
        None,
    )


@mcpApp.post("/listCategories", response_model=Resp)
def list_mcp_categories():
    """返回已启用 MCP 工具的分类摘要，供外部 agent 先发现再调用。"""
    conf = _load_conf()
    return Resp.ok(list_categories(conf.get("mcpTools") or []))


@mcpApp.post("/listTools", response_model=Resp)
def list_mcp_tools(input: McpCatalogInput):
    """返回工具入参说明。不包含源码、地址和请求头。"""
    conf = _load_conf()
    try:
        data = list_tools(conf.get("mcpTools") or [], input.category, input.keyword)
    except ValueError as exc:
        return Resp.fail(str(exc))
    return Resp.ok(data)


def _resolve_flow_conf(tool: Dict[str, Any]) -> Tuple[str, Dict[str, Any]]:
    conf = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
    flow_id = str(conf.get("flowId") or "").strip()
    if not flow_id:
        raise RuntimeError(i18n_t("errors.flowid_is_not_configured"))
    return flow_id, conf


def _request_timeout(tool_conf: Dict[str, Any]) -> float:
    raw = tool_conf.get("timeout")
    if raw is None or raw == "":
        return 60
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return 60
    if value < 5:
        return 5
    if value > 600:
        return 600
    return value


def _resolve_request_conf(tool: Dict[str, Any]) -> Tuple[str, str, Dict[str, Any]]:
    conf = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
    url = str(conf.get("url") or "").strip()
    if not url:
        raise RuntimeError(i18n_t("errors.url_is_not_configured"))
    method = str(conf.get("method") or "get").strip().lower()
    return url, method, conf


def _resolve_pyfunc_conf(tool: Dict[str, Any]) -> Tuple[str, str, Dict[str, Any]]:
    conf = tool.get("conf") if isinstance(tool.get("conf"), dict) else {}
    entry = str(conf.get("entry") or "").strip()
    if not entry:
        raise RuntimeError(i18n_t("errors.entry_is_not_configured"))
    code = conf.get("code")
    code = code if isinstance(code, str) else ""
    if not code.strip():
        raise RuntimeError(i18n_t("errors.code_is_not_configured"))
    return entry, code, conf


def _to_jsonable(value: Any) -> Any:
    try:
        json.dumps(value, ensure_ascii=False)
        return value
    except Exception:
        try:
            return json.loads(json.dumps(value, ensure_ascii=False, default=str))
        except Exception:
            return str(value)


def _exec_py_func(code: str, entry: str, params: Dict[str, Any]) -> Any:
    ns: Dict[str, Any] = {}
    exec(code, ns, ns)
    func = ns.get(entry)
    if not callable(func):
        raise RuntimeError(i18n_t("errors.entry_function_not_found", detail=entry))
    try:
        result = func(params)
    except TypeError:
        result = func(**params)
    if inspect.iscoroutine(result):
        result = asyncio.run(result)
    return result


@mcpApp.post("/callTool", response_model=Resp)
async def call_tool(input: Ai.McpToolCallInput):
    conf = _load_conf()
    tool = _pick_tool(conf, input.toolId)
    if not tool:
        return Resp.fail(i18n_t("errors.tool_not_found"))
    if tool.get("enable") is False:
        return Resp.fail(i18n_t("errors.tool_is_unavailable"))

    tool_type = str(tool.get("type") or "").strip()
    params = input.params or {}
    params = params if isinstance(params, dict) else {}

    if tool_type == "flow":
        try:
            flow_id, tool_conf = _resolve_flow_conf(tool)
            in_params = tool_conf.get("inParams")
            default_inputs = _build_inputs_from_in_params(in_params)
            merged: Dict[str, Any] = dict(default_inputs)
            merged.update(params)

            flow_dict = _load_flow_by_id(flow_id)
            if not flow_dict:
                return Resp.fail(i18n_t("errors.flow_not_found"))

            try:
                from services.flowService.flowService import _migrate_flow_asr_audio_oss_path

                _migrate_flow_asr_audio_oss_path(flow_dict)
            except Exception:
                pass
            flow = Flow.Flow(**flow_dict)
            engine = BlockFlowEngine({"llm_provider": llm_provider, "agent_tool_provider": agent_tool_provider})
            result = await engine.execute(flow, inputs=merged)
            return Resp.ok(
                {
                    "sessionId": result.session_id,
                    "success": result.success,
                    "outputs": result.outputs,
                    "error": result.error,
                    "durationMs": result.duration_ms,
                    "flowId": flow_id,
                    "toolConf": tool_conf,
                }
            )
        except Exception as e:
            return Resp.fail(str(e))

    if tool_type == "requestUrl":
        try:
            url, method, tool_conf = _resolve_request_conf(tool)
            in_params = tool_conf.get("inParams")
            default_inputs = _build_inputs_from_in_params(in_params)
            merged: Dict[str, Any] = dict(default_inputs)
            merged.update(params)
            # 未填写的可选参数是 None。原样传给接口会被当成显式 null，
            # 覆盖掉 Pydantic 默认值并触发 422。
            merged = {key: value for key, value in merged.items() if value is not None}

            headers: Dict[str, str] = {
                "Content-Type": "application/json",
                # 标识为 Agent 发起的调用，用于后端 refresh_resource 装饰器识别
                "X-From-Agent": "1",
            }
            extra_headers = tool_conf.get("headers")
            if isinstance(extra_headers, dict):
                for k, v in extra_headers.items():
                    if k is None:
                        continue
                    headers[str(k)] = "" if v is None else str(v)
            # 本机 API 附加令牌，并绕过系统代理直连 - By AICode
            bypass_proxy = prepare_local_api_request(url, headers)

            timeout = _request_timeout(tool_conf)

            def _do_request() -> requests.Response:
                session = requests.Session()
                session.trust_env = not bypass_proxy
                if method in {"get", "head", "delete"}:
                    return session.request(
                        method, url, params=merged, headers=headers, timeout=timeout
                    )
                return session.request(method, url, json=merged, headers=headers, timeout=timeout)

            resp = await asyncio.to_thread(_do_request)
            content_type = (resp.headers.get("Content-Type") or "").lower()
            payload: Any
            if "application/json" in content_type:
                try:
                    payload = resp.json()
                except Exception:
                    payload = resp.text
            else:
                payload = resp.text

            if resp.status_code < 200 or resp.status_code >= 300:
                return Resp.fail(i18n_t("errors.request_failed_http", detail=resp.status_code, extra=payload))

            return Resp.ok(
                {
                    "status": resp.status_code,
                    "data": payload,
                    "headers": dict(resp.headers),
                    "url": url,
                    "method": method,
                }
            )
        except Exception as e:
            return Resp.fail(str(e))

    if tool_type == "pyFunc":
        try:
            entry, code, tool_conf = _resolve_pyfunc_conf(tool)
            in_params = tool_conf.get("inParams")
            default_inputs = _build_inputs_from_in_params(in_params)
            merged: Dict[str, Any] = dict(default_inputs)
            merged.update(params)

            result = await asyncio.to_thread(_exec_py_func, code, entry, merged)
            return Resp.ok(
                {
                    "entry": entry,
                    "result": _to_jsonable(result),
                }
            )
        except Exception as e:
            return Resp.fail(str(e))

    return Resp.fail(i18n_t("errors.unsupported_tool_type"))

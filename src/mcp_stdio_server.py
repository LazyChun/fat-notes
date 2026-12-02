# 通用 stdio MCP 入口
"""
把正在运行的 FatNotes 里已启用的 MCP 工具暴露给任意外部 agent。

不绑定某一种编辑器。客户端只启动本进程，协议是 MCP 标准 stdio：
- discover → POST /app/mcp/listCategories 或 /app/mcp/listTools
- query    → POST /app/mcp/callTool

工具清单来自宿主当前启用的工具，分类由工具标签决定，本进程不内置业务方法。

开发时：python src/mcp_stdio_server.py
打包后：安装目录里的 FatNotesMcp.exe（控制台程序，与无控制台的 FatNotes.exe 分开）
宿主每次启动会把对应命令写到 %LOCALAPPDATA%\\FatNotes\\mcp.json。

环境变量：
- FAT_NOTES_MCP_HOST_URL / FAT_NOTES_PLUGIN_HOST_URL：宿主基地址，默认 http://127.0.0.1:8022
- FAT_NOTES_MCP_TIMEOUT：query 调用超时秒数，默认 330
- FAT_NOTES_API_TOKEN / FAT_API_TOKEN：宿主 API 令牌（优先）
- FAT_API_TOKEN_FILE：令牌文件路径；默认 %TEMP%/fat-notes-api-<port>.token
"""

from __future__ import annotations

import json
import logging
import os
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib import error as _urlerror
from urllib import request as _urlrequest
from urllib.parse import urlparse

_DEFAULT_HOST = "http://127.0.0.1:8022"
_DEFAULT_QUERY_TIMEOUT = 330.0
_DISCOVER_TIMEOUT = 30.0
_SERVER_NAME = "fat-notes"
_SERVER_VERSION = "0.1.0"
_PROTOCOL_VERSIONS = ("2025-06-18", "2025-03-26", "2024-11-05")
_API_AUTH_HEADER = "X-Fat-Api-Token"
_HANDBOOK_URI = "fat-notes://handbook"
_CONFIRM_MARKERS = ("delete", "clear", "reset", "删除", "清空", "重置")

logger = logging.getLogger("fat-notes.mcp")
_MCP_EXE_NAME = "FatNotesMcp.exe"

DISCOVER_TOOL = "discover"
QUERY_TOOL = "query"


def _host_base_url() -> str:
    """解析宿主 HTTP 基地址。"""
    raw = (
        os.getenv("FAT_NOTES_MCP_HOST_URL")
        or os.getenv("FAT_NOTES_PLUGIN_HOST_URL")
        or _DEFAULT_HOST
    )
    return str(raw).strip().rstrip("/")


def _query_timeout() -> float:
    """解析 query 调用超时。"""
    raw = str(os.getenv("FAT_NOTES_MCP_TIMEOUT") or "").strip()
    if not raw:
        return _DEFAULT_QUERY_TIMEOUT
    try:
        value = float(raw)
    except ValueError:
        return _DEFAULT_QUERY_TIMEOUT
    return value if value > 0 else _DEFAULT_QUERY_TIMEOUT


def _host_port() -> str:
    """从宿主 URL 解析端口，供令牌文件命名。"""
    parsed = urlparse(_host_base_url())
    if parsed.port:
        return str(parsed.port)
    return "8022"


def _api_token_file() -> Path:
    """解析宿主发布的本机 API 令牌文件路径。"""
    override = str(os.getenv("FAT_API_TOKEN_FILE") or "").strip()
    if override:
        return Path(override).expanduser()
    return Path(tempfile.gettempdir()) / f"fat-notes-api-{_host_port()}.token"


def _api_token() -> str:
    """读取宿主 API 令牌：环境变量优先，其次读 FatNotes 发布的 token 文件。"""
    for key in ("FAT_NOTES_API_TOKEN", "FAT_API_TOKEN"):
        value = str(os.getenv(key) or "").strip()
        if value:
            return value
    try:
        return _api_token_file().read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def _json_dumps(payload: Any) -> str:
    """序列化为单行 JSON（stdout 协议禁止嵌入换行）。"""
    return json.dumps(payload, ensure_ascii=False, default=str, separators=(",", ":"))


def _request_headers(url: str) -> Dict[str, str]:
    """只给本机 FatNotes 附加令牌。"""
    headers = {"Content-Type": "application/json"}
    parsed = urlparse(url)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        return headers
    token = _api_token()
    if token:
        headers[_API_AUTH_HEADER] = token
    return headers


def _post_json(url: str, payload: Dict[str, Any], timeout: float) -> Dict[str, Any]:
    """POST JSON 到宿主；显式禁用系统代理，避免本机 8022 被劫持。"""
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = _urlrequest.Request(url, data=body, headers=_request_headers(url), method="POST")
    opener = _urlrequest.build_opener(_urlrequest.ProxyHandler({}))
    try:
        with opener.open(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
    except _urlerror.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore")
        hint = ""
        if exc.code == 401 and not _api_token():
            hint = f" 未找到 API 令牌（检查 {_api_token_file()} 或设置 FAT_NOTES_API_TOKEN）"
        raise RuntimeError(f"HTTP {exc.code}: {detail}{hint}") from exc
    except Exception as exc:
        raise RuntimeError(f"无法连接 FatNotes 宿主 {_host_base_url()}：{exc}") from exc
    try:
        data = json.loads(raw)
    except Exception as exc:
        raise RuntimeError(f"宿主返回非 JSON: {raw[:200]}") from exc
    if not isinstance(data, dict):
        raise RuntimeError(f"宿主返回格式异常: {type(data).__name__}")
    return data


def _host_data(path: str, payload: Dict[str, Any], timeout: float) -> Any:
    """调用宿主 MCP 接口并返回 data。"""
    resp = _post_json(f"{_host_base_url()}{path}", payload, timeout)
    if resp.get("isOk") is False:
        raise RuntimeError(resp.get("message") or f"{path} failed")
    return resp.get("data")


def _as_object(value: Any) -> Dict[str, Any]:
    """把工具参数规范成 dict（兼容模型把 JSON 对象写成字符串）。"""
    if value is None:
        return {}
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return {}
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError:
            return {}
        return parsed if isinstance(parsed, dict) else {}
    return {}


def _requires_confirm(tool_name: str) -> bool:
    text = tool_name.lower()
    return any(marker in text for marker in _CONFIRM_MARKERS)


def _sanitize_call_result(data: Any) -> Any:
    """去掉 callTool 带回的响应头，避免令牌进入外部 agent。"""
    if isinstance(data, dict) and "headers" in data and "status" in data:
        return {key: value for key, value in data.items() if key != "headers"}
    return data


def mcp_client_config(host_url: Optional[str] = None) -> Dict[str, Any]:
    """生成任意 MCP 客户端可直接使用的启动配置。

    打包后指向安装目录里的控制台程序；开发时指向当前 Python 和本脚本。
    """
    host = str(host_url or _host_base_url()).strip().rstrip("/") or _DEFAULT_HOST
    if getattr(sys, "frozen", False):
        executable = Path(sys.executable).resolve()
        command = str(executable.with_name(_MCP_EXE_NAME))
        args: List[str] = []
        cwd = str(executable.parent)
    else:
        script = Path(__file__).resolve()
        command = sys.executable
        args = [str(script)]
        cwd = str(script.parents[1])
    return {
        "mcpServers": {
            _SERVER_NAME: {
                "command": command,
                "args": args,
                "cwd": cwd,
                "env": {
                    "FAT_NOTES_PLUGIN_HOST_URL": host,
                    "PYTHONIOENCODING": "utf-8",
                    "PYTHONUNBUFFERED": "1",
                },
            }
        }
    }


def publish_mcp_client_config(host_url: str) -> Path:
    """把当前启动方式写到用户目录，供外部 agent 读取。"""
    base = os.environ.get("LOCALAPPDATA") or str(Path.home())
    target = Path(base) / "FatNotes" / "mcp.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(mcp_client_config(host_url), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return target


def tool_definitions() -> List[Dict[str, Any]]:
    """MCP tools/list 清单。"""
    return [
        {
            "name": DISCOVER_TOOL,
            "description": (
                "发现 FatNotes 当前已启用的 MCP 工具。"
                "分类和工具都来自宿主配置，包含内置工具和用户启用的自定义工具。"
                "无参数返回分类摘要；传 category 返回该分类的入参说明；"
                "传 keyword 按 id、名称、说明和参数搜索。"
                "找到目标后用 query 执行，name 填 discover 返回的工具 id。"
                "名称中含删除、清空、重置的工具必须传 params.confirm=true。"
                "需要 FatNotes 已启动。"
            ),
            "inputSchema": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "description": "可选。discover 无参数时返回的分类名",
                    },
                    "keyword": {
                        "type": "string",
                        "description": "可选。匹配工具 id、名称、说明或参数",
                    },
                },
            },
        },
        {
            "name": QUERY_TOOL,
            "description": (
                "执行 discover 返回的一个 MCP 工具。"
                "name 填工具 id，也可以填完整展示名。"
                "params 的字段名用 discover 里的 params.name，不要用中文 label。"
                "名称中含删除、清空、重置的工具必须传 params.confirm=true。"
            ),
            "inputSchema": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "discover 返回的工具 id 或完整展示名",
                    },
                    "params": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "该工具的参数对象（见 discover 返回的 params）",
                    },
                },
                "required": ["name"],
            },
        },
    ]


def resource_definitions() -> List[Dict[str, Any]]:
    """MCP resources/list。"""
    return [
        {
            "uri": _HANDBOOK_URI,
            "name": "fat-notes MCP 用法手册",
            "description": "discover/query 两步用法，以及删除类操作的确认要求",
            "mimeType": "text/markdown",
        }
    ]


def _handbook_text() -> str:
    return (
        "# fat-notes MCP\n\n"
        "1. `discover` 看当前已启用工具的分类和入参；`query` 执行。\n"
        "2. `query.name` 用 discover 返回的工具 id。\n"
        "3. `query.params` 的键是 `params.name`，不是中文 label。\n"
        "4. 名称里带删除、清空、重置的工具必须 `params.confirm=true`。\n"
        "5. 只暴露已启用工具的说明，不包含源码、请求地址和请求头。\n"
        "6. 需要 FatNotes 在线。工具增删后重新 discover。\n"
        "7. 开发用 `python src/mcp_stdio_server.py`；安装包用同目录的 `FatNotesMcp.exe`。\n"
        "8. 宿主启动后会把可粘贴的客户端配置写到 `%LOCALAPPDATA%\\FatNotes\\mcp.json`。\n"
    )


def call_tool(name: str, arguments: Optional[Dict[str, Any]]) -> Any:
    """按工具名代理到宿主 MCP 接口。"""
    args = arguments if isinstance(arguments, dict) else _as_object(arguments)
    if name == DISCOVER_TOOL:
        category = str(args.get("category") or "").strip()
        keyword = str(args.get("keyword") or "").strip()
        if category or keyword:
            return _host_data(
                "/app/mcp/listTools",
                {"category": category, "keyword": keyword},
                _DISCOVER_TIMEOUT,
            )
        return _host_data("/app/mcp/listCategories", {}, _DISCOVER_TIMEOUT)
    if name == QUERY_TOOL:
        tool_name = str(args.get("name") or "").strip()
        if not tool_name:
            raise RuntimeError("query 需要 name（请先调用 discover 查看工具 id）")
        params = dict(_as_object(args.get("params")))
        for key, value in args.items():
            if key not in ("name", "params"):
                params.setdefault(key, value)
        if _requires_confirm(tool_name) and params.get("confirm") is not True:
            raise RuntimeError(f"{tool_name} 必须传 params.confirm=true")
        params.pop("confirm", None)
        data = _host_data(
            "/app/mcp/callTool",
            {"toolId": tool_name, "params": params},
            _query_timeout(),
        )
        return _sanitize_call_result(data)
    raise RuntimeError(f"未知工具: {name}（可用: {DISCOVER_TOOL}, {QUERY_TOOL}）")


def _tool_result(payload: Any, is_error: bool = False) -> Dict[str, Any]:
    """包装 MCP tools/call 返回。"""
    text = payload if isinstance(payload, str) else _json_dumps(payload)
    return {
        "content": [{"type": "text", "text": text}],
        "isError": bool(is_error),
    }


def _rpc_result(req_id: Any, result: Any) -> Dict[str, Any]:
    """构造 JSON-RPC 成功响应。"""
    return {"jsonrpc": "2.0", "id": req_id, "result": result}


def _rpc_error(req_id: Any, code: int, message: str) -> Dict[str, Any]:
    """构造 JSON-RPC 错误响应。"""
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}


def _negotiate_protocol(requested: str) -> str:
    """选择双方都支持的协议版本。"""
    if requested in _PROTOCOL_VERSIONS:
        return requested
    return _PROTOCOL_VERSIONS[-1]


def handle_rpc(message: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """处理一条 MCP JSON-RPC 消息；notification 返回 None。"""
    if not isinstance(message, dict):
        return _rpc_error(None, -32600, "Invalid Request")

    method = str(message.get("method") or "")
    req_id = message.get("id")
    params = message.get("params") if isinstance(message.get("params"), dict) else {}
    is_notification = "id" not in message

    if method == "initialize":
        requested = str(params.get("protocolVersion") or "")
        return _rpc_result(
            req_id,
            {
                "protocolVersion": _negotiate_protocol(requested),
                "capabilities": {
                    "tools": {"listChanged": False},
                    "resources": {"listChanged": False},
                },
                "serverInfo": {"name": _SERVER_NAME, "version": _SERVER_VERSION},
                "instructions": (
                    "fat-notes MCP：1) discover 查看当前已启用工具的分类和入参；"
                    "2) query 按工具 id 执行。工具集由宿主配置决定。"
                    "删除、清空、重置必须 params.confirm=true。"
                    "可读取 resource fat-notes://handbook。"
                    "需要 FatNotes 已启动。只暴露已启用工具，不含实现细节。"
                ),
            },
        )

    if method == "notifications/initialized" or method.startswith("notifications/"):
        return None

    if is_notification:
        return None

    if method == "ping":
        return _rpc_result(req_id, {})

    if method == "tools/list":
        return _rpc_result(req_id, {"tools": tool_definitions()})

    if method == "tools/call":
        name = str(params.get("name") or "").strip()
        arguments = params.get("arguments")
        try:
            result = call_tool(name, arguments if isinstance(arguments, dict) else _as_object(arguments))
            return _rpc_result(req_id, _tool_result(result, is_error=False))
        except Exception as exc:
            logger.warning("tools/call %s failed: %s", name, exc)
            return _rpc_result(req_id, _tool_result({"success": False, "error": str(exc)}, is_error=True))

    if method == "resources/list":
        return _rpc_result(req_id, {"resources": resource_definitions()})

    if method == "resources/read":
        uri = str(params.get("uri") or "").strip()
        if uri != _HANDBOOK_URI:
            return _rpc_error(req_id, -32602, f"Unknown resource: {uri}")
        return _rpc_result(
            req_id,
            {
                "contents": [
                    {
                        "uri": uri,
                        "mimeType": "text/markdown",
                        "text": _handbook_text(),
                    }
                ]
            },
        )

    if method == "resources/templates/list":
        return _rpc_result(req_id, {"resourceTemplates": []})

    return _rpc_error(req_id, -32601, f"Method not found: {method}")


def _configure_stdio() -> None:
    """stdio 使用 UTF-8，避免 Windows 默认代码页破坏协议。"""
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")


def _write_message(payload: Dict[str, Any]) -> None:
    """向 stdout 写出一条 MCP 消息并立即 flush。"""
    sys.stdout.write(_json_dumps(payload) + "\n")
    sys.stdout.flush()


def serve() -> None:
    """stdio 主循环。"""
    _configure_stdio()
    logging.basicConfig(
        level=logging.INFO,
        stream=sys.stderr,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    logger.info("fat-notes MCP ready host=%s version=%s", _host_base_url(), _SERVER_VERSION)
    while True:
        line = sys.stdin.readline()
        if not line:
            break
        line = line.strip()
        if not line:
            continue
        try:
            message = json.loads(line)
        except json.JSONDecodeError as exc:
            _write_message(_rpc_error(None, -32700, f"Parse error: {exc}"))
            continue
        try:
            response = handle_rpc(message)
        except Exception as exc:
            logger.exception("handle_rpc failed")
            req_id = message.get("id") if isinstance(message, dict) else None
            _write_message(_rpc_error(req_id, -32603, f"Internal error: {exc}"))
            continue
        if response is not None:
            _write_message(response)


if __name__ == "__main__":
    serve()

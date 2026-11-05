"""
FatNotes 本地 API 的进程级鉴权与来源校验工具。

@author By AICode
@date 2026-11-01
"""

import hmac
import os
import tempfile
from pathlib import Path
from typing import Mapping, MutableMapping
from urllib.parse import urlparse

API_AUTH_COOKIE = "fat_api_token"
API_AUTH_HEADER = "x-fat-api-token"
API_TOKEN_ENV = "FAT_API_TOKEN"
API_TOKEN_FILE_ENV = "FAT_API_TOKEN_FILE"


# 获取当前进程继承的本地 API 令牌 - By AICode
def get_api_token() -> str:
    return str(os.environ.get(API_TOKEN_ENV) or "").strip()


# 返回指定服务端口对应的运行时令牌文件路径 - By AICode
def get_api_token_file(server_port: int | str | None = None) -> Path:
    override = str(os.environ.get(API_TOKEN_FILE_ENV) or "").strip()
    if override:
        return Path(override).expanduser()
    port = str(server_port or os.environ.get("FAT_SERVER_PORT") or "8022").strip()
    safe_port = port if port.isdigit() else "8022"
    return Path(tempfile.gettempdir()) / f"fat-notes-api-{safe_port}.token"


# 原子发布当前本机 API 令牌，供独立 MCP 进程读取 - By AICode
def publish_api_token_file(server_port: int | str | None = None) -> Path:
    token = get_api_token()
    if not token:
        raise RuntimeError("FAT_API_TOKEN is not initialized")
    token_file = get_api_token_file(server_port)
    token_file.parent.mkdir(parents=True, exist_ok=True)
    file_descriptor, temp_name = tempfile.mkstemp(
        prefix=f".{token_file.name}.",
        suffix=".tmp",
        dir=str(token_file.parent),
    )
    temp_file = Path(temp_name)
    try:
        with os.fdopen(file_descriptor, "w", encoding="utf-8") as file:
            file.write(token)
        os.replace(temp_file, token_file)
        try:
            token_file.chmod(0o600)
        except OSError:
            pass
        return token_file
    finally:
        try:
            temp_file.unlink(missing_ok=True)
        except OSError:
            pass


# 返回当前 UI 服务允许使用的精确来源列表 - By AICode
def get_allowed_ui_origins() -> list[str]:
    ui_port = str(os.environ.get("FAT_UI_PORT") or "8888").strip()
    if not ui_port.isdigit():
        return []
    return [
        f"http://127.0.0.1:{ui_port}",
        f"http://localhost:{ui_port}",
    ]


# 使用常量时间比较请求令牌，避免时序侧信道 - By AICode
def is_valid_api_token(candidate: str | None) -> bool:
    expected = get_api_token()
    supplied = str(candidate or "").strip()
    return bool(expected and supplied and hmac.compare_digest(expected, supplied))


# 校验请求来源是否精确匹配当前本机 UI 服务 - By AICode
def is_trusted_ui_origin(headers: Mapping[str, str]) -> bool:
    origin = str(headers.get("origin") or "").rstrip("/")
    return bool(origin and origin in get_allowed_ui_origins())


# 校验 HTTP 请求的令牌或可信 UI 来源 - By AICode
def is_http_request_authorized(
    cookies: Mapping[str, str],
    headers: Mapping[str, str],
) -> bool:
    has_valid_token = is_valid_api_token(
        cookies.get(API_AUTH_COOKIE) or headers.get(API_AUTH_HEADER),
    )
    return has_valid_token or is_trusted_ui_origin(headers)


# 校验 WebSocket 的可信 UI 来源或无来源内部调用令牌 - By AICode
def is_websocket_authorized(
    cookies: Mapping[str, str],
    headers: Mapping[str, str],
) -> bool:
    origin = str(headers.get("origin") or "").rstrip("/")
    if origin:
        return is_trusted_ui_origin(headers)
    return is_http_request_authorized(cookies, headers)


# 仅为发往当前本地 API 的服务端请求附加令牌，避免向外部地址泄露 - By AICode
def add_local_api_auth_header(
    url: str,
    headers: MutableMapping[str, str],
) -> None:
    parsed = urlparse(url)
    server_port = str(os.environ.get("FAT_SERVER_PORT") or "8022").strip()
    is_local_host = parsed.hostname in {"127.0.0.1", "localhost"}
    is_current_port = str(parsed.port or "") == server_port
    token = get_api_token()
    if is_local_host and is_current_port and token:
        headers[API_AUTH_HEADER] = token

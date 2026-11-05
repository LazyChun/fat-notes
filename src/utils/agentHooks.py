"""
Agent 调用钩子装饰器。

当 FastAPI 接口被 Agent 调用时（请求头携带 `X-From-Agent: 1`），
装饰器会在接口成功执行后，通过 messageService 广播一条 refreshResource
消息，携带若干业务 key（如 `refresh_catalogs`），前端依据 key 执行相应的
资源刷新动作。

用法示例：

    from fastapi import Request
    from utils import agentHooks

    @blocksApp.post("/deleteBoard", response_model=Resp)
    @agentHooks.refresh_resource("refresh_catalogs")
    async def delete_board(input: BoardInput.Delete, request: Request):
        ...

注意：被装饰的接口函数必须在参数中声明 `request: Request`，
FastAPI 会自动注入 Request 对象。
"""

import functools
from typing import Callable

from fastapi import Request

from utils import fTime

# Agent 调用标识请求头名称（HTTP header 不区分大小写）
AGENT_HEADER = "x-from-agent"


def _is_agent_request(request: Request) -> bool:
    """判断请求是否来自 Agent。"""
    if request is None:
        return False
    try:
        val = request.headers.get(AGENT_HEADER, "")
    except Exception:
        return False
    if not val:
        return False
    return val.strip().lower() not in ("0", "false", "no")


def _extract_request(args: tuple, kwargs: dict) -> Request:
    """从函数参数中提取 Request 对象。"""
    req = kwargs.get("request")
    if isinstance(req, Request):
        return req
    for a in args:
        if isinstance(a, Request):
            return a
    return None


def refresh_resource(*keys: str):
    """
    FastAPI 接口装饰器，用于 Agent 调用后通知前端刷新资源。

    :param keys: 通知前端需要刷新的资源 key，例如 "refresh_catalogs"
    """

    def decorator(func: Callable):
        @functools.wraps(func)
        async def wrapper(*args, **kwargs):
            result = await func(*args, **kwargs)

            # 仅在 Agent 调用且执行成功时广播
            try:
                request = _extract_request(args, kwargs)
                if _is_agent_request(request) and keys:
                    # 判断执行是否成功（Resp 统一返回结构）
                    is_ok = True
                    if isinstance(result, dict) and "isOk" in result:
                        is_ok = bool(result.get("isOk"))
                    if is_ok:
                        # 延迟导入避免与 services 包循环依赖
                        from services import messageService

                        message = {
                            "type": "refreshResource",
                            "time": fTime.now(),
                            "keys": list(keys),
                        }
                        body = kwargs.get("input")
                        raw_board_id = getattr(body, "boardId", None) if body is not None else None
                        if raw_board_id is None and isinstance(body, dict):
                            raw_board_id = body.get("boardId")
                        board_id = str(raw_board_id or "").strip()
                        if board_id:
                            message["boardId"] = board_id
                        await messageService.broadcast(message)
            except Exception as e:
                print("refresh_resource decorator error:", e)

            return result

        return wrapper

    return decorator

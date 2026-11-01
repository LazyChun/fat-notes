# -*- coding: utf-8 -*-
"""
宿主原生对话框 / 系统路径能力 —— 供子插件（bespoke plugin backend）通过 hostCall 使用。

- pick_files(): 原生打开文件对话框（多选 + 类型过滤），返回真实磁盘路径
- pick_folder(): 原生选择文件夹对话框
- open_path(): 在资源管理器中打开 / 选中某个路径

进程模型：hostCall 在 FastAPI 子进程中执行，那里没有 pywebview 窗口对象，
因此 pick_files / pick_folder 优先走 HTTP 回调 UI 进程（FAT_UI_PORT 端口），
由 main.py 的 /pickFilesDialog、/selectFolder 路由在窗口所在进程弹原生对话框；
仅当本进程恰好持有窗口对象时才走同进程快路径。
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from typing import Any, Dict, List, Optional
from urllib import request as _urlrequest
from utils.apiSecurity import API_AUTH_HEADER, get_api_token

_CREATE_NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0

_DIALOG_TIMEOUT_S = 600  # 用户在对话框停留的最长等待
# 窗口 uid 固定传 "master"：UI 进程 findWindow 带单窗口兜底，总能找到主窗口
_WINDOW_UID = "master"


def _ui_base_url() -> str:
    """UI 进程（pywebview + Bottle）的 HTTP 基址，子进程启动前已注入 FAT_UI_PORT。"""
    port = (os.getenv("FAT_UI_PORT") or "").strip()
    return f"http://127.0.0.1:{port}" if port else ""


def _http_call_ui(method: str, path: str, payload: Optional[Dict[str, Any]],
                  timeout: float = _DIALOG_TIMEOUT_S) -> Dict[str, Any]:
    """跨进程回调 UI 进程路由。显式禁用系统代理（127.0.0.1 必须直连）。"""
    base = _ui_base_url()
    if not base:
        raise RuntimeError("FAT_UI_PORT 未设置，无法回调 UI 进程")
    data = None
    headers = {}
    if method == "POST":
        data = json.dumps(payload or {}, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    # 子进程回调 UI 服务时携带同一进程级令牌 - By AICode
    headers[API_AUTH_HEADER] = get_api_token()
    req = _urlrequest.Request(f"{base}{path}", data=data, headers=headers, method=method)
    opener = _urlrequest.build_opener(_urlrequest.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _find_window():
    """查找宿主主窗口（复用 main.py findWindow 的单窗口回退逻辑）。"""
    try:
        import webview
    except Exception:
        return None
    for win in webview.windows:
        if getattr(win, "uid", None) == "master":
            return win
    if len(webview.windows) == 1:
        return webview.windows[0]
    try:
        from utils import winNative

        browser_view = getattr(winNative, "BrowserView", None)
        instances = browser_view.instances if browser_view else {}
        if len(instances) == 1:
            return next(iter(instances.values()))
    except Exception:
        pass
    return None


def _build_filter_string(filters: Any) -> tuple:
    """把 [{description, extensions: [..]}] 转成 pywebview 的 file_types 元组。

    兼容 pywebview winforms 的 "描述 (*.ext;*.ext)" 解析约定（与宿主 /selectZipFile 一致）。
    """
    if not filters:
        return ()
    if isinstance(filters, str):
        return (filters,)
    out: List[str] = []
    if isinstance(filters, (list, tuple)):
        for item in filters:
            if isinstance(item, str):
                out.append(item)
                continue
            if not isinstance(item, dict):
                continue
            desc = str(item.get("description") or "Files")
            exts = item.get("extensions")
            if isinstance(exts, (list, tuple)) and exts:
                joined = ";".join(
                    e if str(e).startswith("*") else f"*.{str(e).lstrip('.')}"
                    for e in exts
                )
                out.append(f"{desc} ({joined})")
            else:
                out.append(desc)
    return tuple(out)


def pick_files(multiple: bool = True, filters: Any = None) -> Dict[str, Any]:
    """原生打开对话框，返回 {paths: [绝对路径...], cancelled: bool}。

    hostCall 场景运行在 FastAPI 子进程（无窗口对象），回调 UI 进程弹对话框；
    本进程持有窗口时（如 UI 进程内直接调用）走同进程快路径。
    """
    win = _find_window()
    if win is not None:
        import webview

        file_types = _build_filter_string(filters)
        try:
            if file_types:
                result = win.create_file_dialog(
                    webview.OPEN_DIALOG, allow_multiple=bool(multiple), file_types=file_types
                )
            else:
                result = win.create_file_dialog(webview.OPEN_DIALOG, allow_multiple=bool(multiple))
        except TypeError:
            # 兼容旧版 pywebview：不传 allow_multiple 时退化为单选用法
            result = win.create_file_dialog(webview.OPEN_DIALOG)
        except Exception as e:
            return {"paths": [], "cancelled": False, "error": str(e)}
        if not result:
            return {"paths": [], "cancelled": True}
        if isinstance(result, str):
            result = [result]
        return {"paths": [os.path.normpath(str(p)) for p in result], "cancelled": False}

    # 跨进程：回调 UI 进程的 /pickFilesDialog（main.py 注册）
    try:
        resp = _http_call_ui(
            "POST",
            f"/pickFilesDialog/{_WINDOW_UID}",
            {"multiple": bool(multiple), "filters": filters},
        )
    except Exception as e:
        return {"paths": [], "cancelled": False, "error": f"宿主对话框回调失败: {e}"}
    if not resp.get("isOk"):
        return {"paths": [], "cancelled": False, "error": resp.get("message") or "宿主窗口不可用"}
    data = resp.get("data") or {}
    paths = data.get("paths") or []
    return {"paths": [os.path.normpath(str(p)) for p in paths], "cancelled": bool(data.get("cancelled"))}


def pick_folder() -> Dict[str, Any]:
    """原生文件夹对话框，返回 {path, cancelled}。跨进程时回调 UI 进程 /selectFolder。"""
    win = _find_window()
    if win is not None:
        import webview

        try:
            result = win.create_file_dialog(webview.FOLDER_DIALOG)
        except Exception as e:
            return {"path": None, "cancelled": False, "error": str(e)}
        if not result:
            return {"path": None, "cancelled": True}
        return {"path": os.path.normpath(str(result[0])), "cancelled": False}

    try:
        resp = _http_call_ui("GET", f"/selectFolder/{_WINDOW_UID}")
    except Exception as e:
        return {"path": None, "cancelled": False, "error": f"宿主对话框回调失败: {e}"}
    if not resp.get("isOk"):
        return {"path": None, "cancelled": False, "error": resp.get("message") or "宿主窗口不可用"}
    path = (resp.get("data") or {}).get("path")
    return {"path": os.path.normpath(str(path)) if path else None, "cancelled": not path}


def open_path(path: Any, select: bool = False) -> Dict[str, Any]:
    """打开（或选中）本地路径。select=True 时在资源管理器中定位文件。"""
    raw = str(path or "").strip()
    if not raw:
        return {"ok": False, "error": "empty path"}
    target = os.path.normpath(raw)
    if not os.path.exists(target):
        return {"ok": False, "error": f"路径不存在: {target}"}
    try:
        if os.name == "nt" and select:
            subprocess.Popen(
                ["explorer", "/select,", target],
                creationflags=_CREATE_NO_WINDOW,
            )
        else:
            reveal = os.path.dirname(target) if os.path.isfile(target) else target
            if not reveal:
                reveal = target
            os.startfile(reveal)  # type: ignore[attr-defined]
        return {"ok": True, "path": target}
    except Exception as e:
        return {"ok": False, "error": str(e)}

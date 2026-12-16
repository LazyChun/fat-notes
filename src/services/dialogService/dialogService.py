# -*- coding: utf-8 -*-
"""
宿主原生对话框 / 系统路径能力 —— 供子插件（bespoke plugin backend）通过 hostCall 使用。

- pick_files(): 原生打开文件对话框（多选 + 类型过滤），返回真实磁盘路径
- pick_folder(): 原生选择文件夹对话框
- open_path(): 在资源管理器中打开 / 选中某个路径
- save_file(): 原生另存为对话框并写入文本 / base64 内容

进程模型：hostCall 在 FastAPI 子进程中执行，那里没有 pywebview 窗口对象，
因此 pick_files / pick_folder / save_file 优先走 HTTP 回调 UI 进程（FAT_UI_PORT 端口），
由 main.py 的 /pickFilesDialog、/selectFolder、/saveFileDialog 路由在窗口所在进程弹原生对话框；
仅当本进程恰好持有窗口对象时才走同进程快路径。
"""

from __future__ import annotations

import base64
import json
import os
import re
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


def _http_call_ui(method: str, path: str, payload: Optional[Dict[str, Any]] = None,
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
        resp = _http_call_ui("GET", f"/selectFolder/{_WINDOW_UID}", None)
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


def _save_dialog_type():
    """兼容新旧 pywebview 的另存为对话框常量。"""
    import webview

    file_dialog = getattr(webview, "FileDialog", None)
    if file_dialog is not None and hasattr(file_dialog, "SAVE"):
        return file_dialog.SAVE
    return webview.SAVE_DIALOG


def _sanitize_save_filename(raw_name: Any, default: str = "export") -> str:
    """生成可交给系统另存为对话框的安全文件名。"""
    name = os.path.basename(str(raw_name or "").replace("\\", "/")).strip()
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .")
    return name or default


def _preferred_extension(filters: Any) -> str:
    """从 filters 取第一个扩展名（带点），没有则返回空串。"""
    if not isinstance(filters, (list, tuple)):
        return ""
    for item in filters:
        if not isinstance(item, dict):
            continue
        exts = item.get("extensions")
        if not isinstance(exts, (list, tuple)) or not exts:
            continue
        ext = str(exts[0] or "").strip().lstrip("*.")
        if ext:
            return "." + ext.lower()
    return ""


def _ensure_save_extension(path: str, filters: Any) -> str:
    """若用户未写扩展名，则按 filters 补上首选后缀。"""
    preferred = _preferred_extension(filters)
    if not preferred:
        return path
    lower = path.lower()
    if lower.endswith(preferred):
        return path
    # 已有其他扩展名时尊重用户选择
    base = os.path.basename(path)
    if "." in base:
        return path
    return path + preferred


def _default_save_directory() -> str:
    """另存为对话框初始目录：用户主目录。"""
    save_dir = os.path.expanduser("~")
    if os.path.isdir(save_dir):
        return save_dir
    return os.environ.get("USERPROFILE") or os.getcwd()


def pick_save_path(filename: Any = "export.txt", filters: Any = None) -> Dict[str, Any]:
    """原生另存为对话框，仅返回路径 {path, cancelled, error?}。"""
    suggested = _sanitize_save_filename(filename)
    win = _find_window()
    if win is not None:
        file_types = _build_filter_string(filters)
        try:
            kwargs: Dict[str, Any] = {
                "directory": _default_save_directory(),
                "save_filename": suggested,
            }
            if file_types:
                kwargs["file_types"] = file_types
            result = win.create_file_dialog(_save_dialog_type(), **kwargs)
        except TypeError:
            try:
                result = win.create_file_dialog(
                    _save_dialog_type(),
                    save_filename=suggested,
                )
            except Exception as e:
                return {"path": None, "cancelled": False, "error": str(e)}
        except Exception as e:
            return {"path": None, "cancelled": False, "error": str(e)}
        if not result:
            return {"path": None, "cancelled": True}
        path = result[0] if not isinstance(result, str) else result
        path = _ensure_save_extension(os.path.normpath(str(path)), filters)
        return {"path": path, "cancelled": False}

    try:
        resp = _http_call_ui(
            "POST",
            f"/saveFileDialog/{_WINDOW_UID}",
            {"filename": suggested, "filters": filters},
        )
    except Exception as e:
        return {"path": None, "cancelled": False, "error": f"宿主对话框回调失败: {e}"}
    if not resp.get("isOk"):
        return {
            "path": None,
            "cancelled": False,
            "error": resp.get("message") or "宿主窗口不可用",
        }
    data = resp.get("data") or {}
    if data.get("cancelled"):
        return {"path": None, "cancelled": True}
    path = data.get("path")
    if not path:
        return {"path": None, "cancelled": True}
    path = _ensure_save_extension(os.path.normpath(str(path)), filters)
    return {"path": path, "cancelled": False}


def _decode_save_content(content: Any, encoding: str) -> bytes:
    """按 encoding 解码待写入内容。encoding=utf-8|base64。"""
    enc = (encoding or "utf-8").strip().lower()
    if enc == "base64":
        raw = str(content or "").strip()
        if "," in raw and raw.lower().startswith("data:"):
            raw = raw.split(",", 1)[-1].strip()
        return base64.b64decode(raw)
    if isinstance(content, bytes):
        return content
    text = "" if content is None else str(content)
    return text.encode("utf-8")


def save_file(
    filename: Any = "export.txt",
    content: Any = "",
    encoding: str = "utf-8",
    filters: Any = None,
) -> Dict[str, Any]:
    """弹出另存为并写入文件，返回 {path, cancelled, error?}。"""
    picked = pick_save_path(filename=filename, filters=filters)
    if picked.get("error"):
        return {"path": None, "cancelled": False, "error": picked["error"]}
    if picked.get("cancelled") or not picked.get("path"):
        return {"path": None, "cancelled": True}
    path = str(picked["path"])
    try:
        payload = _decode_save_content(content, encoding)
    except Exception as e:
        return {"path": None, "cancelled": False, "error": f"内容解码失败: {e}"}
    try:
        folder = os.path.dirname(path)
        if folder:
            os.makedirs(folder, exist_ok=True)
        with open(path, "wb") as out:
            out.write(payload)
    except Exception as e:
        return {"path": None, "cancelled": False, "error": str(e)}
    return {"path": path, "cancelled": False}

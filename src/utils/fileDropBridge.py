# -*- coding: utf-8 -*-
"""把拖进 WebView2 的文件原路径交回页面。

Excel / Word / PPT / PDF 卡片要引用原文件，和粘贴一样。
FastAPI 在子进程里，读不到这次拖放，所以路径留在界面进程。
页面必须在 drop 事件里同步调用 postMessageWithAdditionalObjects，
晚了 WebView2 就不再给出路径。
"""
import os
import threading
import time

from webview.dom import _dnd_state

_lock = threading.Lock()


def _message_text(args):
    try:
        return str(args.get_WebMessageAsJson() or "")
    except Exception:
        return ""


def _is_files_dropped(text):
    stripped = text.strip()
    return stripped in ('"FilesDropped"', "FilesDropped")


def _additional_objects(args):
    for name in ("get_AdditionalObjects", "AdditionalObjects"):
        try:
            value = getattr(args, name)
        except Exception:
            continue
        try:
            value = value() if callable(value) else value
        except Exception:
            continue
        if value is not None:
            return value
    return None


def _paths_from_args(args):
    additional = _additional_objects(args)
    if additional is None:
        return []
    paths = []
    try:
        items = list(additional)
    except Exception as exc:
        print(f"[file-drop] list files failed: {exc}")
        return []
    for item in items:
        path = ""
        try:
            path = str(getattr(item, "Path", "") or "")
        except Exception:
            path = ""
        if path:
            paths.append((os.path.basename(path), path))
    return paths


def _store_paths(paths):
    with _lock:
        _dnd_state["paths"] = paths
        _dnd_state["updated_at"] = time.time()


def install():
    try:
        from webview.platforms.edgechromium import EdgeChrome
    except Exception as exc:
        print(f"[file-drop] skip path bridge: {exc}")
        return
    # 没人注册 pywebview 的 drop 监听时，原处理会直接丢掉文件路径
    _dnd_state["num_listeners"] = max(1, int(_dnd_state.get("num_listeners") or 0))
    if getattr(EdgeChrome, "_fat_drop_patched", False):
        return
    original = EdgeChrome.on_script_notify

    def on_script_notify(self, sender, args):
        text = _message_text(args)
        if not _is_files_dropped(text):
            return original(self, sender, args)
        paths = _paths_from_args(args)
        if paths:
            _store_paths(paths)
            return None
        # 自己没解析到时留给 pywebview 原逻辑再试一次
        before = len(_dnd_state.get("paths") or [])
        result = original(self, sender, args)
        current = list(_dnd_state.get("paths") or [])
        if len(current) > before:
            with _lock:
                _dnd_state["updated_at"] = time.time()
        elif not current:
            print("[file-drop] FilesDropped had no path")
        return result

    EdgeChrome.on_script_notify = on_script_notify
    EdgeChrome._fat_drop_patched = True


def take_dropped_paths():
    """等这次拖放写入路径。drop 消息和这次调用的先后不固定。"""
    started = time.time()
    deadline = started + 1.2
    while True:
        with _lock:
            updated = float(_dnd_state.get("updated_at") or 0)
            paths = list(_dnd_state.get("paths") or [])
            if paths and updated >= started - 1.0:
                _dnd_state["paths"] = []
                _dnd_state["updated_at"] = 0
                return [{"name": name, "path": path} for name, path in paths]
        if time.time() >= deadline:
            return []
        time.sleep(0.02)


def attach(window):
    try:
        window.expose(take_dropped_paths)
    except Exception as exc:
        print(f"[file-drop] expose failed: {exc}")

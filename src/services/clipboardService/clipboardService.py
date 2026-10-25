"""读取系统剪切板，供文件面板粘贴成卡片。

图片、视频写入缓存后建图片卡、视频卡。
纯文本和文本文件建 Markdown 卡。
Excel / Word / PPT / PDF 沿用各卡片「选择文件」的处理格式，卡片直接引用原文件路径。
"""
from __future__ import annotations

import io
import json
import os
import time
from typing import List, Optional, Tuple

from fastapi import APIRouter

from d_types import Resp
from locales import t as i18n_t
from services.cacheService.cacheService import (
    CacheStoreError,
    store_image_bytes,
    store_image_from_path,
    store_video_from_path,
)

clipboardApp = APIRouter()

_MAX_PASTE_ITEMS = 40
_MAX_TEXT_CHARS = 2_000_000
_MAX_TEXT_BYTES = 8 * 1024 * 1024
_MAX_JSON_PARSE_BYTES = 4 * 1024 * 1024
_MAX_JSON_BYTES = 32 * 1024 * 1024

_IMAGE_EXTS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".bmp",
    ".svg",
    ".ico",
    ".avif",
    ".heic",
    ".heif",
    ".tif",
    ".tiff",
}
_VIDEO_EXTS = {".mp4", ".webm", ".ogg", ".ogv", ".mov", ".m4v"}
_TEXT_EXTS = {".md", ".markdown", ".txt", ".text"}
_EXCEL_EXTS = {".xlsx", ".xlsm", ".xls", ".csv"}
_WORD_EXTS = {".docx", ".doc"}
_PPT_EXTS = {".pptx", ".fatppt", ".pptl"}
_PDF_EXTS = {".pdf"}


def _as_paths(data) -> List[str]:
    if not data:
        return []
    if isinstance(data, str):
        return [data] if data else []
    try:
        return [str(item) for item in list(data) if item]
    except Exception:
        return []


def _clipboard_has_image(clip) -> bool:
    for fmt in (
        getattr(clip, "CF_DIB", None),
        getattr(clip, "CF_DIBV5", None),
        getattr(clip, "CF_BITMAP", None),
    ):
        if fmt and clip.IsClipboardFormatAvailable(fmt):
            return True
    for name in ("PNG", "image/png", "JFIF", "GIF", "image/jpeg"):
        try:
            fmt = clip.RegisterClipboardFormat(name)
        except Exception:
            continue
        if fmt and clip.IsClipboardFormatAvailable(fmt):
            return True
    return False


def _read_clipboard() -> Tuple[List[str], str, bool]:
    """返回 (文件路径, 纯文本, 是否有位图)。读不到剪切板时三项都为空。"""
    files: List[str] = []
    text = ""
    has_image = False
    try:
        import win32clipboard
    except ImportError:
        return files, text, has_image

    last_error: Optional[Exception] = None
    for _ in range(5):
        try:
            win32clipboard.OpenClipboard()
        except Exception as exc:
            last_error = exc
            time.sleep(0.05)
            continue
        try:
            if win32clipboard.IsClipboardFormatAvailable(win32clipboard.CF_HDROP):
                files = _as_paths(
                    win32clipboard.GetClipboardData(win32clipboard.CF_HDROP)
                )
            has_image = _clipboard_has_image(win32clipboard)
            if win32clipboard.IsClipboardFormatAvailable(win32clipboard.CF_UNICODETEXT):
                raw = win32clipboard.GetClipboardData(win32clipboard.CF_UNICODETEXT)
                text = raw if isinstance(raw, str) else str(raw or "")
            return files, text, has_image
        except Exception as exc:
            last_error = exc
        finally:
            try:
                win32clipboard.CloseClipboard()
            except Exception:
                pass
        time.sleep(0.05)
    if last_error:
        print(f"[clipboard] read failed: {last_error}")
    return files, text, has_image


def _grab_files_or_image():
    """ImageGrab 在文件列表和位图之间二选一。失败时返回空。"""
    try:
        from PIL import Image, ImageGrab
    except ImportError:
        return [], None
    try:
        grabbed = ImageGrab.grabclipboard()
    except Exception as exc:
        print(f"[clipboard] grab image failed: {exc}")
        return [], None
    if isinstance(grabbed, list):
        return [str(item) for item in grabbed if item], None
    if isinstance(grabbed, Image.Image):
        return [], grabbed
    return [], None


def _unique_files(paths: List[str]) -> List[str]:
    seen = set()
    result = []
    for path in paths:
        raw = str(path or "").strip().strip('"')
        if not raw or not os.path.isfile(raw):
            continue
        key = os.path.normcase(os.path.abspath(raw))
        if key in seen:
            continue
        seen.add(key)
        result.append(os.path.abspath(raw))
    return result


def _classify_json(path: str) -> Optional[str]:
    try:
        size = os.path.getsize(path)
    except OSError:
        return None
    if size <= 0 or size > _MAX_JSON_BYTES:
        return None
    try:
        with open(path, "rb") as rf:
            raw = rf.read(256 * 1024)
    except OSError:
        return None
    sample = raw.decode("utf-8-sig", errors="ignore")
    if '"slides"' in sample:
        hint = "ppt"
    elif '"sheetOrder"' in sample or '"sheets"' in sample:
        hint = "excel"
    elif '"dataStream"' in sample or '"textRuns"' in sample:
        hint = "word"
    else:
        return None
    if size > _MAX_JSON_PARSE_BYTES:
        return hint
    try:
        with open(path, "r", encoding="utf-8-sig") as rf:
            data = json.load(rf)
    except Exception:
        return hint
    if not isinstance(data, dict):
        return None
    slides = data.get("slides")
    if isinstance(slides, list):
        return "ppt"
    if "sheets" in data or "sheetOrder" in data:
        return "excel"
    body = data.get("body")
    if isinstance(body, dict) and ("dataStream" in body or "textRuns" in body):
        return "word"
    return None


def _kind_for_path(path: str) -> Optional[str]:
    ext = os.path.splitext(path)[1].lower()
    if ext in _IMAGE_EXTS:
        return "image"
    if ext in _VIDEO_EXTS:
        return "video"
    if ext in _TEXT_EXTS:
        return "markdown"
    if ext in _EXCEL_EXTS:
        return "excel"
    if ext in _WORD_EXTS:
        return "word"
    if ext in _PPT_EXTS:
        return "ppt"
    if ext in _PDF_EXTS:
        return "pdf"
    if ext == ".json":
        return _classify_json(path)
    return None


def _store_error_message(exc: CacheStoreError, file_name: str) -> str:
    if exc.code == "video_too_large":
        return i18n_t("errors.video_too_large", detail=exc.detail or "1GB")
    if exc.code == "image_too_large":
        return i18n_t("errors.image_too_large", detail=exc.detail or "80MB")
    if exc.code == "unsupported":
        return i18n_t("errors.unsupported_file_type", detail=exc.detail or file_name)
    return i18n_t("errors.failed_to_read_file_2", detail=file_name)


def _read_text_file(path: str) -> Tuple[Optional[str], Optional[str]]:
    try:
        size = os.path.getsize(path)
    except OSError:
        return None, i18n_t("errors.file_not_found")
    if size > _MAX_TEXT_BYTES:
        return None, i18n_t(
            "errors.failed_to_read_file_2", detail=os.path.basename(path)
        )
    try:
        with open(path, "rb") as rf:
            raw = rf.read()
    except OSError:
        return None, i18n_t(
            "errors.failed_to_read_file_2", detail=os.path.basename(path)
        )
    text = None
    if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
        try:
            text = raw.decode("utf-16")
        except UnicodeDecodeError:
            text = None
    if text is None:
        for encoding in ("utf-8-sig", "utf-8", "gbk"):
            try:
                text = raw.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
    if text is None:
        return None, i18n_t(
            "errors.failed_to_read_file_2", detail=os.path.basename(path)
        )
    notice = None
    if len(text) > _MAX_TEXT_CHARS:
        text = text[:_MAX_TEXT_CHARS]
        notice = i18n_t(
            "errors.clipboard_text_truncated", detail=str(_MAX_TEXT_CHARS)
        )
    return text, notice


def _limit_text(text: str) -> Tuple[str, Optional[str]]:
    cleaned = text.replace("\x00", "")
    if len(cleaned) <= _MAX_TEXT_CHARS:
        return cleaned, None
    return cleaned[:_MAX_TEXT_CHARS], i18n_t(
        "errors.clipboard_text_truncated", detail=str(_MAX_TEXT_CHARS)
    )


def _image_to_png_bytes(img) -> bytes:
    if img.mode in ("P", "LA"):
        converted = img.convert("RGBA")
    elif img.mode not in ("RGB", "RGBA"):
        converted = img.convert("RGB")
    else:
        converted = img
    buf = io.BytesIO()
    converted.save(buf, format="PNG")
    return buf.getvalue()


def _materialize_file(path: str, kind: str) -> Tuple[Optional[dict], Optional[str]]:
    file_name = os.path.basename(path)
    try:
        if kind == "image":
            stored = store_image_from_path(path)
            return {
                "kind": "image",
                "fileName": file_name,
                "cacheKey": stored["cacheKey"],
                "ext": stored["ext"],
            }, None
        if kind == "video":
            stored = store_video_from_path(path)
            return {
                "kind": "video",
                "fileName": file_name,
                "cacheKey": stored["cacheKey"],
                "ext": stored["ext"],
            }, None
        if kind == "markdown":
            text, notice = _read_text_file(path)
            if text is None or not str(text).strip():
                return None, notice
            return {
                "kind": "markdown",
                "fileName": file_name,
                "text": text,
            }, notice
        file_type = os.path.splitext(file_name)[1].lstrip(".").lower() or kind
        return {
            "kind": kind,
            "fileName": file_name,
            "filePath": path,
            "fileType": file_type,
        }, None
    except CacheStoreError as exc:
        return None, _store_error_message(exc, file_name)
    except Exception as exc:
        print(f"[clipboard] materialize failed, path={path}, error={exc}")
        return None, i18n_t("errors.failed_to_read_file_2", detail=file_name)


def _collect(materialize: bool):
    files, text, has_image = _read_clipboard()
    files = _unique_files(files)
    image = None
    # 右键只判断能不能粘贴。截图的位图等到真正粘贴时再解码，避免菜单卡住。
    if not files and (materialize or not has_image):
        extra_files, image = _grab_files_or_image()
        files = _unique_files(extra_files)
        if files:
            image = None
            has_image = False

    entries = []
    if files:
        for path in files:
            kind = _kind_for_path(path)
            if not kind:
                continue
            if kind == "markdown" and not materialize:
                preview, _notice = _read_text_file(path)
                if not preview or not str(preview).strip():
                    continue
            entries.append((path, kind))
        limited = entries[:_MAX_PASTE_ITEMS]
        truncated = len(entries) > _MAX_PASTE_ITEMS
        if not materialize:
            return {
                "pasteable": bool(entries),
                "truncated": truncated,
                "limit": _MAX_PASTE_ITEMS,
            }
        items = []
        errors = []
        for path, kind in limited:
            item, notice = _materialize_file(path, kind)
            if item:
                items.append(item)
            if notice:
                errors.append(notice)
        return {
            "pasteable": bool(items) or bool(errors),
            "items": items,
            "errors": errors,
            "truncated": truncated,
            "limit": _MAX_PASTE_ITEMS,
        }

    if has_image or image is not None:
        if not materialize:
            return {"pasteable": True, "truncated": False, "limit": _MAX_PASTE_ITEMS}
        if image is None:
            _, image = _grab_files_or_image()
        if image is None:
            return {
                "pasteable": False,
                "items": [],
                "errors": [i18n_t("errors.failed_to_read_file")],
                "truncated": False,
                "limit": _MAX_PASTE_ITEMS,
            }
        try:
            stored = store_image_bytes(_image_to_png_bytes(image), ".png")
        except CacheStoreError as exc:
            return {
                "pasteable": False,
                "items": [],
                "errors": [_store_error_message(exc, "paste.png")],
                "truncated": False,
                "limit": _MAX_PASTE_ITEMS,
            }
        return {
            "pasteable": True,
            "items": [
                {
                    "kind": "image",
                    "fileName": f"paste_{int(time.time() * 1000)}.png",
                    "cacheKey": stored["cacheKey"],
                    "ext": stored["ext"],
                }
            ],
            "errors": [],
            "truncated": False,
            "limit": _MAX_PASTE_ITEMS,
        }

    cleaned = str(text or "").replace("\x00", "")
    if cleaned.strip():
        if not materialize:
            return {"pasteable": True, "truncated": False, "limit": _MAX_PASTE_ITEMS}
        limited_text, notice = _limit_text(cleaned)
        errors = [notice] if notice else []
        return {
            "pasteable": True,
            "items": [{"kind": "markdown", "text": limited_text}],
            "errors": errors,
            "truncated": False,
            "limit": _MAX_PASTE_ITEMS,
        }

    if materialize:
        return {
            "pasteable": False,
            "items": [],
            "errors": [],
            "truncated": False,
            "limit": _MAX_PASTE_ITEMS,
        }
    return {"pasteable": False, "truncated": False, "limit": _MAX_PASTE_ITEMS}


@clipboardApp.post("/peek", response_model=Resp)
def peek_clipboard():
    try:
        data = _collect(False)
        return Resp.ok(
            {
                "pasteable": bool(data.get("pasteable")),
            }
        )
    except Exception as exc:
        print(f"[clipboard] peek failed: {exc}")
        return Resp.ok({"pasteable": False})


@clipboardApp.post("/take", response_model=Resp)
def take_clipboard():
    try:
        data = _collect(True)
        return Resp.ok(
            {
                "items": data.get("items") or [],
                "errors": data.get("errors") or [],
                "truncated": bool(data.get("truncated")),
                "limit": data.get("limit") or _MAX_PASTE_ITEMS,
            }
        )
    except Exception as exc:
        print(f"[clipboard] take failed: {exc}")
        return Resp.fail("errors.failed_to_read_file_2", detail=str(exc))

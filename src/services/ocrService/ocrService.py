from __future__ import annotations

import importlib.util
import sys
import asyncio
import ctypes
from typing import Any, Dict, List, Optional, Tuple
from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel

from d_types import Resp

ocrApp = APIRouter()

_OCR_CACHE: Dict[str, Any] = {
    "initialized": False,
    "systemBackend": "none",
    "engines": {},
}


def _is_module_available(module_name: str) -> bool:
    try:
        return importlib.util.find_spec(module_name) is not None
    except Exception:
        return False


def _normalize_lang_tag(lang: Optional[str]) -> Optional[str]:
    if not lang:
        return None
    raw = str(lang).strip()
    if not raw:
        return None
    first = raw.split(",")[0].strip()
    if not first:
        return None
    lower = first.lower()
    if lower == "cn":
        return "zh-CN"
    if lower == "en":
        return "en-US"
    return first


def _run_local_script_sync(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
) -> Any:
    from services.localPkgsService.localPkgsService import resident_process

    resp = resident_process.execute_sync(script, func, args=args or [], kwargs=kwargs or {})
    if isinstance(resp, dict) and resp.get("status") == "success":
        return resp.get("result")
    if isinstance(resp, dict) and resp.get("error"):
        raise RuntimeError(str(resp.get("error")))
    raise RuntimeError("local script execution failed")


def _is_local_paddleocr_available() -> bool:
    try:
        _run_local_script_sync("paddleocr_script.py", "get_version")
        return True
    except Exception:
        return False


def init_ocr_engines() -> Dict[str, Any]:
    if sys.platform == "win32":
        available_winrt = (
            _is_module_available("winrt")
            and _is_module_available("winrt.windows.foundation")
            and _is_module_available("winrt.windows.media.ocr")
        )
    else:
        available_winrt = False
    available_windows_ocr = available_winrt
    available_paddleocr = _is_local_paddleocr_available()

    system_backend = "none"
    if available_windows_ocr:
        system_backend = "windows_ocr"
    elif available_paddleocr:
        system_backend = "paddleocr"

    engines: Dict[str, Dict[str, Any]] = {
        "system": {"available": system_backend != "none", "backend": system_backend},
        "paddleocr": {"available": available_paddleocr},
        "winrt": {"available": available_winrt},
    }

    _OCR_CACHE["initialized"] = True
    _OCR_CACHE["systemBackend"] = system_backend
    _OCR_CACHE["engines"] = engines
    return _OCR_CACHE


def get_ocr_cache() -> Dict[str, Any]:
    if not _OCR_CACHE.get("initialized"):
        init_ocr_engines()
    return _OCR_CACHE


def _map_paddleocr_lang(lang: Optional[str]) -> str:
    norm = _normalize_lang_tag(lang)
    if not norm:
        return "ch"
    lower = norm.lower()
    if lower in ("zh-cn", "zh_cn", "cn"):
        return "ch"
    if lower in ("en-us", "en_us", "en"):
        return "en"
    return "ch"


async def _paddleocr_recognize(image_bytes: bytes, lang: Optional[str]) -> Dict[str, Any]:
    import base64

    image_base64 = base64.b64encode(image_bytes).decode("ascii")
    mapped_lang = _map_paddleocr_lang(lang)

    result = await asyncio.to_thread(
        _run_local_script_sync,
        "paddleocr_script.py",
        "ocr_image_base64",
        None,
        {"image_base64": image_base64, "lang": mapped_lang, "use_angle_cls": True, "use_gpu": False, "cls": True},
    )

    lines = []
    if isinstance(result, dict) and isinstance(result.get("lines"), list):
        lines = result.get("lines") or []

    items: List[Dict[str, Any]] = []
    texts: List[str] = []
    for line in lines:
        if not isinstance(line, dict):
            continue
        text = str(line.get("text") or "")
        score_raw = line.get("score")
        score = float(score_raw) if score_raw is not None else None
        box = line.get("box")
        if text.strip():
            texts.append(text)
        items.append({"text": text, "score": score, "box": box})

    return {"text": "\n".join(texts).strip(), "items": items}


async def _windows_system_ocr(image_bytes: bytes, lang: Optional[str]) -> Dict[str, Any]:
    if not (sys.platform == "win32"):
        return {"text": "", "items": [], "error": "system ocr is windows only"}

    lang_tag = _normalize_lang_tag(lang)

    if not _is_module_available("winrt"):
        return {"text": "", "items": [], "error": "winrt not installed"}

    def _run_in_sta_thread() -> Dict[str, Any]:
        ole32 = ctypes.OleDLL("ole32")
        coinit = 0x2
        hr = ole32.CoInitializeEx(None, coinit)
        try:
            from winrt.windows.graphics.imaging import BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat, SoftwareBitmap
            from winrt.windows.globalization import Language
            from winrt.windows.media.ocr import OcrEngine
            from winrt.windows.storage.streams import DataWriter, InMemoryRandomAccessStream

            async def _run() -> Dict[str, Any]:
                engine = None
                if lang_tag:
                    try:
                        engine = OcrEngine.try_create_from_language(Language(lang_tag))
                    except Exception:
                        engine = None
                if engine is None:
                    engine = OcrEngine.try_create_from_user_profile_languages()
                if engine is None:
                    return {"text": "", "items": [], "error": "system ocr engine not available"}

                stream = InMemoryRandomAccessStream()
                writer = DataWriter(stream)
                writer.write_bytes(image_bytes)
                await writer.store_async()
                await writer.flush_async()
                writer.detach_stream()
                stream.seek(0)

                decoder = await BitmapDecoder.create_async(stream)
                bitmap = await decoder.get_software_bitmap_async()
                try:
                    bitmap = SoftwareBitmap.convert(
                        bitmap,
                        BitmapPixelFormat.BGRA8,
                        BitmapAlphaMode.PREMULTIPLIED,
                    )
                except Exception:
                    pass

                result = await engine.recognize_async(bitmap)
                text = (result.text or "").strip()
                return {"text": text, "items": []}

            return asyncio.run(_run())
        finally:
            try:
                if hr in (0, 1):
                    ole32.CoUninitialize()
            except Exception:
                pass

    try:
        return await asyncio.wait_for(asyncio.to_thread(_run_in_sta_thread), timeout=25)
    except asyncio.TimeoutError:
        return {"text": "", "items": [], "error": "system ocr timeout"}
    except Exception as e:
        return {"text": "", "items": [], "error": str(e)}


async def recognize_text(
    image_bytes: bytes, ocr_type: Optional[str], lang: Optional[str]
) -> Tuple[str, Dict[str, Any]]:
    cache = get_ocr_cache()
    requested = (ocr_type or "system").strip().lower()

    if requested == "system":
        backend = cache.get("systemBackend")
        if backend == "windows_ocr":
            try:
                return "system", await _windows_system_ocr(image_bytes, lang)
            except Exception:
                if cache["engines"].get("paddleocr", {}).get("available"):
                    return "system", await _paddleocr_recognize(image_bytes, lang)
                return "system", {"text": "", "items": [], "error": "system ocr failed"}
        if backend == "paddleocr":
            return "system", await _paddleocr_recognize(image_bytes, lang)
        return "system", {"text": "", "items": [], "error": "no ocr engine available"}

    if cache["engines"].get(requested, {}).get("available"):
        if requested == "paddleocr":
            return requested, await _paddleocr_recognize(image_bytes, lang)

    if cache.get("systemBackend") != "none":
        return await recognize_text(image_bytes, "system", lang)
    return requested, {"text": "", "items": [], "error": "no ocr engine available"}


@ocrApp.get("/engines")
async def list_engines():
    cache = get_ocr_cache()
    return Resp.ok(cache)


@ocrApp.post("/recognize")
async def recognize(
    file: UploadFile = File(...),
    ocrType: str = Form("system"),
    lang: Optional[str] = Form(None),
):
    try:
        image_bytes = await file.read()
        engine_used, result = await recognize_text(image_bytes, ocrType, lang)
        return Resp.ok({"engineUsed": engine_used, "result": result})
    except Exception as e:
        return Resp.fail(str(e))


class ScreenshotRecognizeInput(BaseModel):
    region: Optional[Dict[str, Any]] = None
    ocrType: str = "system"
    lang: Optional[str] = None


@ocrApp.post("/recognizeRegion")
async def recognize_region(input: ScreenshotRecognizeInput):
    region = input.region or {}
    try:
        image_base64 = region.get("imageBase64")
        if isinstance(image_base64, str) and image_base64.strip():
            import base64

            image_bytes = base64.b64decode(image_base64.strip())
            engine_used, result = await recognize_text(image_bytes, input.ocrType, input.lang)
            return Resp.ok({"engineUsed": engine_used, "result": result})
    except Exception:
        pass

    try:
        import pyautogui
    except Exception:
        return Resp.fail("截图失败")

    try:
        x = int(region.get("x", 0) or 0)
        y = int(region.get("y", 0) or 0)
        w = region.get("w")
        h = region.get("h")
        if w is None or h is None:
            region_tuple = None
        else:
            region_tuple = (x, y, int(w), int(h))
    except Exception:
        region_tuple = None

    try:
        img = pyautogui.screenshot(region=region_tuple)
    except Exception:
        return Resp.fail("截图失败")

    try:
        import io

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        image_bytes = buf.getvalue()
    except Exception:
        return Resp.fail("截图失败")

    try:
        engine_used, result = await recognize_text(image_bytes, input.ocrType, input.lang)
        return Resp.ok({"engineUsed": engine_used, "result": result})
    except Exception as e:
        return Resp.fail(str(e))

import base64
import hashlib
import mimetypes
import os
import re
import shutil
import uuid
from typing import Optional
from urllib.parse import unquote, urlparse

import requests
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from fastapi import File, UploadFile

from services import configService
from d_types import Resp
from locales import t as i18n_t

cacheApp = APIRouter()
imgs_cache_path = configService.get_cache_path("imgs")
videos_cache_path = configService.get_cache_path("videos")

_VIDEO_EXTS = {".mp4", ".webm", ".ogg", ".ogv", ".mov", ".m4v"}
_VIDEO_MEDIA_TYPES = {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".ogg": "video/ogg",
    ".ogv": "video/ogg",
    ".mov": "video/quicktime",
}
_CACHE_KEY_RE = re.compile(r"^[a-f0-9]{64}$")
_MAX_VIDEO_BYTES = 1024 * 1024 * 1024
_MAX_IMAGE_BYTES = 80 * 1024 * 1024
_VIDEO_READ_CHUNK = 1024 * 1024
_IMAGE_EXT_RE = re.compile(r"^\.[a-z0-9]{1,8}$")


def _normalize_ext(ext: str) -> str:
    if not ext:
        return ""
    if not ext.startswith("."):
        ext = f".{ext}"
    return ext.lower()


def _build_cache_key(image_url: str) -> str:
    return hashlib.sha256(image_url.encode("utf-8")).hexdigest()


def _normalize_image_url(image_url: str) -> str:
    url = (image_url or "").strip()
    if not url:
        return ""

    lowered = url.lower()
    if lowered.startswith(("http%3a", "https%3a")):
        try:
            url = unquote(url)
        except Exception:
            pass

    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError(i18n_t("errors.invalid_image_url", detail=url))

    return url


def _guess_ext_from_url(image_url: str) -> str:
    try:
        parsed = urlparse(image_url)
        ext = os.path.splitext(parsed.path)[1]
        ext = _normalize_ext(ext)
        if 0 < len(ext) <= 10:
            return ext
    except Exception:
        pass
    return ""


def _guess_ext_from_content_type(content_type: str) -> str:
    if not content_type:
        return ""
    pure_type = content_type.split(";")[0].strip().lower()
    guessed = mimetypes.guess_extension(pure_type) or ""
    if guessed == ".jpe":
        guessed = ".jpg"
    return _normalize_ext(guessed)


def _find_cached_file(cache_key: str) -> Optional[str]:
    if not os.path.isdir(imgs_cache_path):
        return None
    prefix = f"{cache_key}."
    for name in os.listdir(imgs_cache_path):
        if name.startswith(prefix):
            full_path = os.path.join(imgs_cache_path, name)
            if os.path.isfile(full_path):
                return full_path
    return None


def _download_and_cache_image(image_url: str, cache_key: str) -> str:
    resp = requests.get(
        image_url,
        timeout=20,
        headers={"User-Agent": "FatNotes-CacheImage/1.0"},
    )
    resp.raise_for_status()
    content = resp.content
    if not content:
        raise ValueError(i18n_t("errors.empty_image_content"))

    ext = _guess_ext_from_content_type(resp.headers.get("Content-Type", ""))
    if not ext:
        ext = _guess_ext_from_url(image_url)
    if not ext:
        ext = ".img"

    target_path = os.path.join(imgs_cache_path, f"{cache_key}{ext}")
    tmp_path = f"{target_path}.tmp"
    with open(tmp_path, "wb") as wf:
        wf.write(content)
    os.replace(tmp_path, target_path)
    return target_path


def _ensure_cache_file(image_url: str) -> str:
    normalized_url = _normalize_image_url(image_url)
    os.makedirs(imgs_cache_path, exist_ok=True)
    cache_key = _build_cache_key(normalized_url)
    cached_path = _find_cached_file(cache_key)
    if cached_path:
        return cached_path
    return _download_and_cache_image(normalized_url, cache_key)


# 读取缓存图片
def read_cache_image(image_url: str) -> bytes:
    target_path = _ensure_cache_file(image_url)
    with open(target_path, "rb") as rf:
        return rf.read()


@cacheApp.get("/readCacheImage")
def read_cache_image_api(imageUrl: str):
    image_url = (imageUrl or "").strip()
    if not image_url:
        raise HTTPException(status_code=404)

    try:
        target_path = _ensure_cache_file(image_url)
        media_type = mimetypes.guess_type(target_path)[0] or "application/octet-stream"
        return FileResponse(target_path, media_type=media_type)
    except Exception as e:
        print(f"[cacheService] readCacheImage failed, imageUrl={image_url}, error={e}")
        raise HTTPException(status_code=404)


@cacheApp.post("/uploadImage")
async def upload_image(file: UploadFile = File(...)):
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail=i18n_t("errors.no_file_provided"))

    os.makedirs(imgs_cache_path, exist_ok=True)
    
    try:
        content = await file.read()
    except Exception as e:
        print(f"[cacheService] upload_image read file failed, error={e}")
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_file"))

    cache_key = hashlib.sha256(content).hexdigest()
    
    ext = _guess_ext_from_content_type(file.content_type or "")
    if not ext:
        ext = _guess_ext_from_url(file.filename or "")
    if not ext:
        ext = ".img"

    target_path = os.path.join(imgs_cache_path, f"{cache_key}{ext}")
    tmp_path = f"{target_path}.tmp"
    
    try:
        with open(tmp_path, "wb") as wf:
            wf.write(content)
        os.replace(tmp_path, target_path)
    except Exception as e:
        print(f"[cacheService] upload_image write file failed, error={e}")
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_file"))

    return Resp.ok({"cacheKey": cache_key, "ext": ext})


@cacheApp.get("/readCacheImageByKey")
def read_cache_image_by_key(cacheKey: str, ext: str):
    if not cacheKey:
        raise HTTPException(status_code=400, detail=i18n_t("errors.cachekey_is_required"))
    
    try:
        target_path = os.path.join(imgs_cache_path, f"{cacheKey}{ext}")
        if not os.path.exists(target_path):
            raise HTTPException(status_code=404, detail=i18n_t("errors.image_not_found"))
        
        media_type = mimetypes.guess_type(target_path)[0] or "application/octet-stream"
        return FileResponse(target_path, media_type=media_type)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[cacheService] readCacheImageByKey failed, cacheKey={cacheKey}, error={e}")
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_image"))


def _video_ext_from_upload(file: UploadFile) -> str:
    name_ext = _normalize_ext(os.path.splitext(file.filename or "")[1])
    if name_ext in _VIDEO_EXTS:
        return name_ext
    type_ext = _guess_ext_from_content_type(file.content_type or "")
    if type_ext == ".qt":
        type_ext = ".mov"
    if type_ext in _VIDEO_EXTS:
        return type_ext
    return ""


def _safe_video_path(cache_key: str, ext: str) -> str:
    key = (cache_key or "").strip().lower()
    if not _CACHE_KEY_RE.fullmatch(key):
        raise HTTPException(status_code=400, detail=i18n_t("errors.invalid_parameters"))
    ext_norm = _normalize_ext(ext)
    if ext_norm not in _VIDEO_EXTS:
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.unsupported_file_type", detail=ext or ""),
        )
    root = os.path.realpath(videos_cache_path)
    target = os.path.realpath(os.path.join(root, f"{key}{ext_norm}"))
    if os.path.normcase(os.path.dirname(target)) != os.path.normcase(root):
        raise HTTPException(status_code=400, detail=i18n_t("errors.invalid_path"))
    return target


def _remove_quiet(path: str) -> None:
    try:
        if path and os.path.exists(path):
            os.remove(path)
    except Exception:
        pass


# 上传视频。按内容哈希落盘，播放接口支持 Range，便于拖动进度
@cacheApp.post("/uploadVideo")
async def upload_video(file: UploadFile = File(...)):
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail=i18n_t("errors.no_file_provided"))

    ext = _video_ext_from_upload(file)
    if not ext:
        raise HTTPException(
            status_code=400,
            detail=i18n_t(
                "errors.unsupported_file_type",
                detail=file.filename or file.content_type or "",
            ),
        )

    os.makedirs(videos_cache_path, exist_ok=True)
    tmp_path = os.path.join(videos_cache_path, f".uploading-{uuid.uuid4().hex}.tmp")
    hasher = hashlib.sha256()
    size = 0
    try:
        with open(tmp_path, "wb") as wf:
            while True:
                chunk = await file.read(_VIDEO_READ_CHUNK)
                if not chunk:
                    break
                size += len(chunk)
                if size > _MAX_VIDEO_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=i18n_t("errors.video_too_large", detail="1GB"),
                    )
                hasher.update(chunk)
                wf.write(chunk)
        if size <= 0:
            raise HTTPException(status_code=400, detail=i18n_t("errors.no_file_provided"))

        cache_key = hasher.hexdigest()
        target_path = _safe_video_path(cache_key, ext)
        if os.path.isfile(target_path):
            _remove_quiet(tmp_path)
        else:
            os.replace(tmp_path, target_path)
        return Resp.ok({"cacheKey": cache_key, "ext": ext})
    except HTTPException:
        _remove_quiet(tmp_path)
        raise
    except Exception as e:
        _remove_quiet(tmp_path)
        print(f"[cacheService] upload_video failed, error={e}")
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_file"))
    finally:
        await file.close()


@cacheApp.get("/readCacheVideoByKey")
def read_cache_video_by_key(cacheKey: str, ext: str):
    try:
        target_path = _safe_video_path(cacheKey, ext)
        if not os.path.isfile(target_path):
            raise HTTPException(status_code=404, detail=i18n_t("errors.video_not_found"))
        media_type = _VIDEO_MEDIA_TYPES.get(_normalize_ext(ext), "application/octet-stream")
        return FileResponse(target_path, media_type=media_type)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[cacheService] readCacheVideoByKey failed, cacheKey={cacheKey}, error={e}")
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_file"))


class CacheStoreError(Exception):
    def __init__(self, code: str, detail: str = ""):
        super().__init__(code)
        self.code = code
        self.detail = detail


def store_image_bytes(content: bytes, ext: str) -> dict:
    """按内容哈希把图片写入图片缓存，返回 cacheKey 与带点扩展名。"""
    if not content:
        raise CacheStoreError("empty")
    if len(content) > _MAX_IMAGE_BYTES:
        raise CacheStoreError("image_too_large", "80MB")
    ext_norm = _normalize_ext(ext)
    if not _IMAGE_EXT_RE.fullmatch(ext_norm or ""):
        ext_norm = ".png"
    os.makedirs(imgs_cache_path, exist_ok=True)
    cache_key = hashlib.sha256(content).hexdigest()
    target_path = os.path.join(imgs_cache_path, f"{cache_key}{ext_norm}")
    if not os.path.isfile(target_path):
        tmp_path = f"{target_path}.{uuid.uuid4().hex}.tmp"
        try:
            with open(tmp_path, "wb") as wf:
                wf.write(content)
            os.replace(tmp_path, target_path)
        finally:
            _remove_quiet(tmp_path)
    return {"cacheKey": cache_key, "ext": ext_norm}


def store_image_from_path(src_path: str) -> dict:
    """把本地图片文件写入图片缓存。先看体积，避免把超大文件整段读进内存。"""
    if not os.path.isfile(src_path):
        raise CacheStoreError("missing", src_path or "")
    try:
        size = os.path.getsize(src_path)
    except OSError as exc:
        raise CacheStoreError("missing", src_path or "") from exc
    if size <= 0:
        raise CacheStoreError("empty")
    if size > _MAX_IMAGE_BYTES:
        raise CacheStoreError("image_too_large", "80MB")
    with open(src_path, "rb") as rf:
        content = rf.read()
    return store_image_bytes(content, os.path.splitext(src_path)[1])


def store_video_from_path(src_path: str) -> dict:
    """把本地视频复制进视频缓存。播放接口按 cacheKey 读取，并保留原扩展名。"""
    ext = _normalize_ext(os.path.splitext(src_path or "")[1])
    if ext not in _VIDEO_EXTS:
        raise CacheStoreError("unsupported", ext or src_path or "")
    if not os.path.isfile(src_path):
        raise CacheStoreError("missing", src_path or "")
    os.makedirs(videos_cache_path, exist_ok=True)
    tmp_path = os.path.join(videos_cache_path, f".clipboard-{uuid.uuid4().hex}.tmp")
    hasher = hashlib.sha256()
    size = 0
    try:
        with open(src_path, "rb") as rf, open(tmp_path, "wb") as wf:
            while True:
                chunk = rf.read(_VIDEO_READ_CHUNK)
                if not chunk:
                    break
                size += len(chunk)
                if size > _MAX_VIDEO_BYTES:
                    raise CacheStoreError("video_too_large", "1GB")
                hasher.update(chunk)
                wf.write(chunk)
        if size <= 0:
            raise CacheStoreError("empty")
        cache_key = hasher.hexdigest()
        target_path = _safe_video_path(cache_key, ext)
        if os.path.isfile(target_path):
            _remove_quiet(tmp_path)
        else:
            os.replace(tmp_path, target_path)
        return {"cacheKey": cache_key, "ext": ext}
    finally:
        _remove_quiet(tmp_path)


# 通过cacheKey读取图片文件地址
def get_cache_image_path(cache_key: Optional[str], ext: Optional[str]) -> Optional[str]:
    """通过 cacheKey 和文件扩展名获取缓存图片的本地文件路径，文件不存在或参数无效返回 None。"""
    key = (cache_key or "").strip()
    if not key:
        return None

    ext_norm = _normalize_ext(ext or "")
    if ext_norm:
        target_path = os.path.join(imgs_cache_path, f"{key}{ext_norm}")
        if os.path.isfile(target_path):
            return target_path

    # 未指定 ext 或指定 ext 对应文件不存在时，按 cacheKey 前缀查找
    return _find_cached_file(key)


# 通过cacheKey读取图片并转换为 base64 data URL
def get_cache_image_base64_data_url(cache_key: Optional[str], ext: Optional[str]) -> Optional[str]:
    """通过 cacheKey 和文件扩展名读取缓存图片并转为 base64 data URL（形如 data:image/png;base64,xxxx）。
    文件不存在或读取失败返回 None。
    """
    target_path = get_cache_image_path(cache_key, ext)
    if not target_path:
        return None
    try:
        media_type = mimetypes.guess_type(target_path)[0] or "application/octet-stream"
        with open(target_path, "rb") as rf:
            encoded = base64.b64encode(rf.read()).decode("ascii")
        return f"data:{media_type};base64,{encoded}"
    except Exception as e:
        print(f"[cacheService] get_cache_image_base64_data_url failed, cacheKey={cache_key}, ext={ext}, error={e}")
        return None

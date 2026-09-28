import os
import uuid
import mimetypes
from typing import Optional, Dict, Any
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from d_types import Resp
from services import configService, fileService
from locales import t as i18n_t

fileRefApp = APIRouter()

def _guess_image_type(path_or_name: str):
    return mimetypes.guess_type(path_or_name)[0] or "application/octet-stream"


def get_book_path():
    return configService.get_current_opening_book()


def _get_imgs_index_path():
    return os.path.join(get_book_path(), "imgs.json")


def _get_imgs_folder_path():
    return os.path.join(get_book_path(), "imgs")


def _ensure_imgs_storage():
    os.makedirs(_get_imgs_folder_path(), exist_ok=True)
    index_path = _get_imgs_index_path()
    if not os.path.exists(index_path):
        fileService.write_json(index_path, [])


def _load_imgs_index():
    _ensure_imgs_storage()
    index_path = _get_imgs_index_path()
    try:
        items = fileService.read_json_to_dict(index_path, True)
    except Exception:
        items = []
    if not isinstance(items, list):
        items = []
        try:
            fileService.write_json(index_path, items)
        except Exception:
            pass
    return items, index_path


def _split_ref_keys(ref_keys: str):
    if not ref_keys:
        return []
    return [k.strip() for k in ref_keys.split(",") if k and k.strip()]


def _join_ref_keys(keys):
    return ",".join([k for k in keys if k])


def _safe_remove_file(path: str, root_dir: str):
    try:
        abs_root = os.path.abspath(root_dir)
        abs_path = os.path.abspath(path)
        if os.path.commonpath([abs_root, abs_path]) != abs_root:
            return
        if os.path.exists(abs_path) and os.path.isfile(abs_path):
            os.remove(abs_path)
    except Exception:
        pass


def _save_img_and_add_index(
    content: bytes,
    original_name: str,
    content_type: Optional[str] = None,
):
    _ensure_imgs_storage()

    ext = os.path.splitext(original_name)[1] or ""
    storage_name = f"{uuid.uuid4().hex}{ext}"
    storage_folder = "imgs"
    file_id = uuid.uuid4().hex
    ref_key = uuid.uuid4().hex
    storage_path = os.path.join(_get_imgs_folder_path(), storage_name)

    try:
        with open(storage_path, "wb") as f:
            f.write(content)
    except Exception:
        return None

    items, index_path = _load_imgs_index()

    file_type = content_type or _guess_image_type(original_name)
    item = {
        "id": file_id,
        "name": original_name,
        "storageName": storage_name,
        "storageFolder": storage_folder,
        "refKeys": ref_key,
        "fileType": file_type,
    }

    items.append(item)
    try:
        fileService.write_json(index_path, items)
    except Exception:
        _safe_remove_file(storage_path, get_book_path())
        return None

    return {"refKey": ref_key}


@fileRefApp.post("/uploadImg", response_model=Resp)
async def upload_img(file: UploadFile = File(...)):
    if not file or not file.filename:
        return Resp.fail(i18n_t("errors.upload_failed"))

    original_name = file.filename
    try:
        content = await file.read()
    except Exception:
        return Resp.fail(i18n_t("errors.upload_failed"))

    result = _save_img_and_add_index(content, original_name, file.content_type)
    if not result:
        return Resp.fail(i18n_t("errors.upload_failed"))

    return Resp.ok(result)


class RefKeyInput(BaseModel):
    refKey: str


@fileRefApp.post("/deleteImg", response_model=Resp)
async def delete_img(input: RefKeyInput):
    ref_key = (input.refKey or "").strip()
    if not ref_key:
        return Resp.fail(i18n_t("errors.delete_failed"))

    items, index_path = _load_imgs_index()
    if not items:
        return Resp.ok()

    new_items = []
    for item in items:
        ref_keys = _split_ref_keys(str(item.get("refKeys", "") or ""))
        if ref_key not in ref_keys:
            new_items.append(item)
            continue

        ref_keys = [k for k in ref_keys if k != ref_key]
        if ref_keys:
            item["refKeys"] = _join_ref_keys(ref_keys)
            new_items.append(item)
            continue

        storage_folder = item.get("storageFolder") or "imgs"
        storage_name = item.get("storageName") or ""
        if storage_name:
            storage_path = os.path.join(get_book_path(), storage_folder, storage_name)
            _safe_remove_file(storage_path, get_book_path())

    try:
        fileService.write_json(index_path, new_items)
    except Exception:
        return Resp.fail(i18n_t("errors.delete_failed"))

    return Resp.ok()

@fileRefApp.post("/clearImgRef", response_model=Resp)
async def clear_img_ref(input: RefKeyInput):
    return await delete_img(input)


class ScreenshotInput(BaseModel):
    region: Optional[Dict[str, Any]] = None


@fileRefApp.post("/screenshotImg", response_model=Resp)
async def screenshot_img(input: ScreenshotInput):
    try:
        import pyautogui
    except Exception:
        return Resp.fail(i18n_t("errors.screenshot_failed"))

    region = input.region or {}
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
        return Resp.fail(i18n_t("errors.screenshot_failed"))

    try:
        import io

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        content = buf.getvalue()
    except Exception:
        return Resp.fail(i18n_t("errors.screenshot_failed"))

    result = _save_img_and_add_index(content, "screenshot.png", "image/png")
    if not result:
        return Resp.fail(i18n_t("errors.screenshot_failed"))

    return Resp.ok(result)


@fileRefApp.get("/getImg")
async def get_img(refKey: str):
    ref_key = (refKey or "").strip()
    if not ref_key:
        raise HTTPException(status_code=404)

    items, _ = _load_imgs_index()
    for item in items:
        ref_keys = _split_ref_keys(str(item.get("refKeys", "") or ""))
        if ref_key in ref_keys:
            storage_folder = item.get("storageFolder") or "imgs"
            storage_name = item.get("storageName") or ""
            if not storage_name:
                break
            storage_path = os.path.join(get_book_path(), storage_folder, storage_name)
            if not os.path.exists(storage_path):
                break
            media_type = item.get("fileType") or _guess_image_type(storage_path)
            return FileResponse(storage_path, media_type=media_type)

    if os.path.isabs(ref_key) and os.path.exists(ref_key) and os.path.isfile(ref_key):
        media_type = _guess_image_type(ref_key)
        return FileResponse(ref_key, media_type=media_type)

    try:
        book_path = get_book_path()
        target_path = os.path.join(book_path, ref_key)
        abs_target = os.path.abspath(target_path)
        abs_book = os.path.abspath(book_path)
        if os.path.commonpath([abs_book, abs_target]) == abs_book:
            if os.path.exists(abs_target) and os.path.isfile(abs_target):
                media_type = _guess_image_type(abs_target)
                return FileResponse(abs_target, media_type=media_type)
    except Exception:
        pass

    raise HTTPException(status_code=404)


@fileRefApp.get("/getAudio")
async def get_audio(refKey: str):
    ref_key = (refKey or "").strip()
    if not ref_key:
        raise HTTPException(status_code=404)

    if os.path.isabs(ref_key) and os.path.exists(ref_key) and os.path.isfile(ref_key):
        media_type = _guess_image_type(ref_key)
        return FileResponse(ref_key, media_type=media_type, filename=os.path.basename(ref_key))

    raise HTTPException(status_code=404)

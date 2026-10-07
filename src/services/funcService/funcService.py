# 功能Service
import os
import shutil
import mimetypes
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from d_types import Resp
from services import configService, fileService
from utils import fTime, block as blockUtils
from utils.extensionCatalog.buildExport import BuildExportError
from utils.extensionCatalog.exportDirStore import export_if_configured
from locales import t as i18n_t

funcApp = APIRouter()


class BuildFuncInput(BaseModel):
    funcId: str
    funcName: str
    boardId: str
    bookId: Optional[str] = None


def _split_ref_keys(ref_keys: str) -> List[str]:
    if not ref_keys:
        return []
    return [k.strip() for k in ref_keys.split(",") if k and k.strip()]


def _safe_folder_name(name: str) -> Optional[str]:
    n = (name or "").strip()
    if not n:
        return None
    if n != os.path.basename(n):
        return None
    if n in (".", ".."):
        return None
    if any(sep in n for sep in ("/", "\\", os.path.sep)):
        return None
    return n


def _get_book_path(book_id: str) -> str:
    base = configService.get_last_closed_folder()
    return os.path.normpath(os.path.join(base, "books", book_id))


def _read_json_list(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _read_json_dict(path: str) -> Dict[str, Any]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}
    if isinstance(data, dict):
        return data
    return {}



def _write_json(path: str, data: Any) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    fileService.write_json(path, data)


def _resolve_logo_src_path(book_path: str, logo_ref_key: str) -> Optional[str]:
    ref_key = (logo_ref_key or "").strip()
    if not ref_key:
        return None

    if os.path.isabs(ref_key) and os.path.exists(ref_key) and os.path.isfile(ref_key):
        return ref_key

    try:
        index_path = os.path.join(book_path, "imgs.json")
        items = _read_json_list(index_path)
        for item in items:
            ref_keys = _split_ref_keys(str(item.get("refKeys", "") or ""))
            if ref_key not in ref_keys:
                continue
            storage_folder = str(item.get("storageFolder") or "imgs")
            storage_name = str(item.get("storageName") or "")
            if not storage_name:
                return None
            storage_path = os.path.join(book_path, storage_folder, storage_name)
            if os.path.exists(storage_path) and os.path.isfile(storage_path):
                return storage_path
            return None
    except Exception:
        pass

    try:
        target_path = os.path.join(book_path, ref_key)
        abs_target = os.path.abspath(target_path)
        abs_book = os.path.abspath(book_path)
        if os.path.commonpath([abs_book, abs_target]) == abs_book:
            if os.path.exists(abs_target) and os.path.isfile(abs_target):
                return abs_target
    except Exception:
        pass

    return None


def _extract_func_widget(board_file: Dict[str, Any], func_id: str) -> Optional[Dict[str, Any]]:
    if isinstance(board_file, dict):
        blockUtils.normalize_board(board_file)
    widgets = blockUtils.get_blocks(board_file)
    if not isinstance(widgets, list):
        return None
    for w in widgets:
        if isinstance(w, dict) and str(w.get("id", "") or "") == func_id:
            return w
    return None


def _format_panel_size(panel_w: Optional[int], panel_h: Optional[int]) -> str:
    w = panel_w if isinstance(panel_w, int) else "?"
    h = panel_h if isinstance(panel_h, int) else "?"
    return f"(panelW={w}, panelH={h})"


def _resolve_funcs_index_path() -> str:
    funcs_root = configService.get_functions_path()
    funcs_root_str = str(funcs_root or "").strip()
    if funcs_root_str.lower().endswith(".json"):
        return funcs_root_str
    return os.path.join(funcs_root_str, "funcs.json")


def _get_functions_root_dir() -> str:
    funcs_index_path = _resolve_funcs_index_path()
    root_dir = os.path.dirname(funcs_index_path)
    return root_dir or str(configService.get_functions_path() or "").strip()


def _find_func_index_item(funcs_index: List[Dict[str, Any]], func_id: str) -> Optional[Dict[str, Any]]:
    for item in funcs_index:
        if str(item.get("funcId", "") or "") == func_id:
            return item
    return None


@funcApp.post("/buildFunc", response_model=Resp)
async def build_func(input: BuildFuncInput):
    func_id = _safe_folder_name(input.funcId)
    if not func_id:
        return Resp.fail(i18n_t("errors.invalid_function_id"))

    func_name = (input.funcName or "").strip()
    if not func_name:
        return Resp.fail(i18n_t("errors.function_name_cannot_be_empty"))

    board_id = (input.boardId or "").strip()
    if not board_id:
        return Resp.fail(i18n_t("errors.board_id_cannot_be_empty"))

    default_book_id = os.path.basename(configService.get_current_opening_book())
    book_id = _safe_folder_name(input.bookId) if input.bookId else _safe_folder_name(default_book_id)
    if not book_id:
        return Resp.fail(i18n_t("errors.invalid_book_id"))

    book_path = _get_book_path(book_id)
    if not os.path.isdir(book_path):
        return Resp.fail(i18n_t("errors.book_not_found"))

    board_src_path = os.path.join(book_path, "fatFiles", f"{board_id}.json")
    if not os.path.exists(board_src_path):
        return Resp.fail(i18n_t("errors.dashboard_not_found"))

    try:
        board_file = fileService.read_json_to_dict(board_src_path, True)
    except Exception:
        return Resp.fail(i18n_t("errors.failed_to_read_the_dashboard"))
    if not isinstance(board_file, dict):
        return Resp.fail(i18n_t("errors.invalid_dashboard_file_format"))

    func_widget = _extract_func_widget(board_file, func_id)
    if not func_widget:
        return Resp.fail(i18n_t("errors.function_component_not_found"))

    panel_w: Optional[int] = None
    panel_h: Optional[int] = None
    try:
        pos = blockUtils.get_layout(func_widget)
        if isinstance(pos, dict):
            if pos.get("w") is not None:
                panel_w = int(pos.get("w"))
            if pos.get("h") is not None:
                panel_h = int(pos.get("h"))
    except Exception:
        panel_w = None
        panel_h = None

    props = blockUtils.get_options(func_widget)
    logo_ref_key = ""
    if isinstance(props, dict):
        logo_ref_key = str(props.get("logoPath") or (props.get("functionPanel") or {}).get("logoPath") or "").strip()

    func_desc = ""
    func_tags: List[str] = []
    ai_marks = func_widget.get("aiMarks") or {}
    if isinstance(ai_marks, dict):
        func_desc = str(ai_marks.get("description") or "").strip()
        raw_tags = ai_marks.get("tags")
        if isinstance(raw_tags, list):
            func_tags = [str(t).strip() for t in raw_tags if t and str(t).strip()]
        elif isinstance(raw_tags, str):
            func_tags = [k.strip() for k in raw_tags.split(",") if k and k.strip()]

    funcs_index_path = _resolve_funcs_index_path()
    functions_root = _get_functions_root_dir()

    now = fTime.now()
    funcs_index = _read_json_list(funcs_index_path)
    existing_item = None
    for item in funcs_index:
        if str(item.get("funcId", "") or "") == func_id:
            existing_item = item
            break

    if existing_item is None:
        funcs_index.append(
            {
                "funcId": func_id,
                "funcName": func_name,
                "description": func_desc,
                "tags": func_tags,
                "boardId": board_id,
                "bookId": book_id,
                "panelW": panel_w,
                "panelH": panel_h,
                "createTime": now,
                "lastUpdatedTime": now,
            }
        )
    else:
        if not existing_item.get("createTime"):
            existing_item["createTime"] = now
        existing_item["funcName"] = func_name
        existing_item["description"] = func_desc
        existing_item["tags"] = func_tags
        existing_item["boardId"] = board_id
        existing_item["bookId"] = book_id
        existing_item["panelW"] = panel_w
        existing_item["panelH"] = panel_h
        existing_item["lastUpdatedTime"] = now

    try:
        os.makedirs(functions_root, exist_ok=True)
        _write_json(funcs_index_path, funcs_index)
    except Exception:
        return Resp.fail(i18n_t("errors.failed_to_write_funcs_json", detail=_format_panel_size(panel_w, panel_h)))

    func_root = os.path.join(functions_root, func_id)
    boards_dir = os.path.join(func_root, "boards")
    icons_dir = os.path.join(func_root, "icons")
    try:
        os.makedirs(boards_dir, exist_ok=True)
        os.makedirs(icons_dir, exist_ok=True)
    except Exception:
        return Resp.fail(i18n_t("errors.failed_to_create_the_function_directory", detail=_format_panel_size(panel_w, panel_h)))

    dest_board_path = os.path.join(boards_dir, f"{board_id}.json")
    try:
        shutil.copyfile(board_src_path, dest_board_path)
    except Exception:
        return Resp.fail(i18n_t("errors.failed_to_copy_the_dashboard", detail=_format_panel_size(panel_w, panel_h)))

    copied_logo_path = None
    if logo_ref_key:
        logo_src_path = _resolve_logo_src_path(book_path, logo_ref_key)
        if not logo_src_path:
            return Resp.fail(i18n_t("errors.logo_not_found", detail=_format_panel_size(panel_w, panel_h)))
        ext = os.path.splitext(logo_src_path)[1] or ""
        dest_logo_path = os.path.join(icons_dir, f"logo{ext}" if ext else "logo")
        try:
            shutil.copyfile(logo_src_path, dest_logo_path)
            copied_logo_path = dest_logo_path
        except Exception:
            return Resp.fail(i18n_t("errors.failed_to_copy_logo", detail=_format_panel_size(panel_w, panel_h)))

    try:
        export_info = export_if_configured(
            extension_type="func",
            extension_id=func_id,
            name=func_name,
            version="0.0.1",
            description=func_desc,
            package_dir=func_root,
            funcs_candidates=[os.path.join(func_root, "funcs.json")],
        )
    except BuildExportError as exc:
        return Resp.fail(i18n_t("errors.failed_to_export_build_result", detail=str(exc)))

    return Resp.ok(
        {
            "funcId": func_id,
            "funcName": func_name,
            "boardId": board_id,
            "bookId": book_id,
            "funcsIndexPath": funcs_index_path,
            "funcFolder": func_root,
            "boardPath": dest_board_path,
            "logoPath": copied_logo_path,
            "export": export_info,
        }
    )

# 通过funcId获取func图标
@funcApp.get("/getFuncIcon")
async def get_func_icon(funcId: str):
    func_id = _safe_folder_name(funcId)
    if not func_id:
        raise HTTPException(status_code=404)

    icons_dir = os.path.join(_get_functions_root_dir(), func_id, "icons")
    if not os.path.isdir(icons_dir):
        raise HTTPException(status_code=404)

    logo_path = os.path.join(icons_dir, "logo")
    if os.path.exists(logo_path) and os.path.isfile(logo_path):
        media_type = mimetypes.guess_type(logo_path)[0] or "application/octet-stream"
        return FileResponse(logo_path, media_type=media_type)

    try:
        candidates = []
        for name in os.listdir(icons_dir):
            if not name:
                continue
            if name == "logo" or not name.startswith("logo."):
                continue
            full_path = os.path.join(icons_dir, name)
            if os.path.isfile(full_path):
                candidates.append(full_path)

        if not candidates:
            raise HTTPException(status_code=404)

        preferred_exts = [".png", ".jpg", ".jpeg", ".svg", ".webp", ".gif", ".bmp"]
        candidates.sort(
            key=lambda p: (
                preferred_exts.index(os.path.splitext(p)[1].lower())
                if os.path.splitext(p)[1].lower() in preferred_exts
                else 999,
                os.path.basename(p).lower(),
            )
        )
        chosen = candidates[0]
        media_type = mimetypes.guess_type(chosen)[0] or "application/octet-stream"
        return FileResponse(chosen, media_type=media_type)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=404)


@funcApp.get("/getFuncRender")
async def get_func_render(funcId: str):
    func_id = _safe_folder_name(funcId)
    if not func_id:
        return Resp.fail(i18n_t("errors.invalid_function_id"))

    funcs_index_path = _resolve_funcs_index_path()
    funcs_index = _read_json_list(funcs_index_path)
    func_item = _find_func_index_item(funcs_index, func_id)
    if not func_item:
        return Resp.fail(i18n_t("errors.function_not_found"))

    board_id = str(func_item.get("boardId", "") or "").strip()
    if not board_id:
        return Resp.fail(i18n_t("errors.the_function_board_id_does_not_exist"))

    func_root = os.path.join(_get_functions_root_dir(), func_id)
    board_path = os.path.join(func_root, "boards", f"{board_id}.json")
    if not os.path.exists(board_path):
        return Resp.fail(i18n_t("errors.function_dashboard_not_found"))

    board_file = _read_json_dict(board_path)
    if isinstance(board_file, dict):
        blockUtils.normalize_board(board_file)
    widgets = blockUtils.get_blocks(board_file)
    if not isinstance(widgets, list):
        return Resp.fail(i18n_t("errors.invalid_function_dashboard_format"))

    func_widget = _extract_func_widget(board_file, func_id)
    if not func_widget:
        return Resp.fail(i18n_t("errors.function_component_not_found"))

    props = blockUtils.get_options(func_widget)
    func_panel = {}
    if isinstance(props, dict):
        func_panel = props.get("functionPanel") or {}

    w_box = None
    if isinstance(func_panel, dict):
        w_box = func_panel.get("box")

    if not isinstance(w_box, dict):
        return Resp.fail(i18n_t("errors.function_component_container_not_found"))

    cols = 24
    try:
        pos = blockUtils.get_layout(func_widget)
        if isinstance(pos, dict) and pos.get("w") is not None:
            cols = int(pos.get("w") or 24)
    except Exception:
        cols = 24

    return Resp.ok(
        {
            "func": func_item,
            "funcFolder": func_root,
            "boardId": board_id,
            "boardPath": board_path,
            "cols": cols,
            "wBox": w_box,
            "blocks": [w for w in widgets if isinstance(w, dict)],
        }
    )

# 添加一个功能列表查询接口
@funcApp.get("/listFuncs")
async def list_functions():
    funcs_index_path = _resolve_funcs_index_path()
    try:
        data = fileService.read_json_to_dict(funcs_index_path, True)
    except FileNotFoundError:
        return Resp.ok([])
    except Exception as e:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_funcs_json", detail=e))
    if isinstance(data, list):
        funcs_index = [x for x in data if isinstance(x, dict)]
        funcs_index.sort(
            key=lambda x: str(x.get("lastUpdatedTime") or x.get("createTime") or ""),
            reverse=True,
        )
        return Resp.ok(funcs_index)
    return Resp.ok([])

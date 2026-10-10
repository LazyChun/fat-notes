import os
import re
import tempfile
import uuid
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, File, UploadFile
from pydantic import BaseModel

from d_types import Resp
from services import configService, fileService
from locales import t as i18n_t

componentConfApp = APIRouter()


class IdInput(BaseModel):
    id: str


class ValidateRuleItem(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    errorMessage: Optional[str] = None
    validateFn: str = ""


class CreateValidateRuleInput(BaseModel):
    name: str
    description: Optional[str] = None
    errorMessage: Optional[str] = None
    validateFn: str = ""


class UpdateValidateRuleInput(BaseModel):
    id: str
    name: Optional[str] = None
    description: Optional[str] = None
    errorMessage: Optional[str] = None
    validateFn: Optional[str] = None


class IconItem(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    iconType: str = "builtin"
    icon: Optional[str] = None


class CreateIconInput(BaseModel):
    name: str
    description: Optional[str] = None
    iconType: str = "builtin"
    icon: Optional[str] = None


class UpdateIconInput(BaseModel):
    id: str
    name: Optional[str] = None
    description: Optional[str] = None
    iconType: Optional[str] = None
    icon: Optional[str] = None


class EnsureBuiltinIconsInput(BaseModel):
    names: List[str] = []


class AddBarLayoutPayload(BaseModel):
    # 添加栏配置的可编辑内容，是否应用由单独接口维护 - By AICode
    name: str
    description: Optional[str] = None
    categoryOrder: List[str] = []
    hiddenCategories: List[str] = []
    componentOrder: List[str] = []
    hiddenComponents: List[str] = []
    functionOrder: List[str] = []
    hiddenFunctions: List[str] = []


class UpdateAddBarLayoutInput(AddBarLayoutPayload):
    id: str


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _normalize_items_conf(raw: Any) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        raw = {}
    items = raw.get("items", [])
    if not isinstance(items, list):
        items = []
    return {"items": items}


def _read_items_conf(path: str) -> Dict[str, Any]:
    try:
        return fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}


def _write_items_conf(path: str, conf: Dict[str, Any]) -> None:
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def _load_items_conf(path: str) -> Dict[str, Any]:
    conf = _normalize_items_conf(_read_items_conf(path))
    try:
        _write_items_conf(path, conf)
    except Exception as e:
        print(f"Failed to write to {path}: {e}")
    return conf


def _name_exists(items: List[Dict[str, Any]], name: str, exclude_id: Optional[str]) -> bool:
    name_norm = (name or "").strip()
    if not name_norm:
        return False
    for it in items:
        if exclude_id and it.get("id") == exclude_id:
            continue
        if str(it.get("name") or "").strip() == name_norm:
            return True
    return False


def _validate_icon_type(icon_type: str) -> Tuple[bool, str]:
    v = (icon_type or "").strip() or "builtin"
    if v not in ("builtin", "custom"):
        return False, "iconType 只能是 builtin 或 custom"
    return True, v


def _validate_rule_conf_path() -> str:
    return configService.get_validate_rules_conf_path()


def _icons_conf_path() -> str:
    return configService.get_icons_conf_path()


def _add_bar_layouts_conf_path() -> str:
    # 组件添加栏配置文件路径 - By AICode
    return configService.get_add_bar_layouts_conf_path()


def _string_list(value: Any) -> List[str]:
    # 收成去重后的字符串列表 - By AICode
    if not isinstance(value, list):
        return []
    result: List[str] = []
    seen = set()
    for item in value:
        text = str(item or "").strip()
        if not text or text in seen:
            continue
        seen.add(text)
        result.append(text)
    return result


def _clean_optional_text(value: Optional[str]) -> Optional[str]:
    # 空白描述存成空 - By AICode
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _layout_from_raw(raw: Any, applied: bool) -> Optional[Dict[str, Any]]:
    # 单条添加栏配置 - By AICode
    if not isinstance(raw, dict):
        return None
    item_id = str(raw.get("id") or "").strip()
    name = str(raw.get("name") or "").strip()
    if not item_id or not name:
        return None
    return {
        "id": item_id,
        "name": name,
        "description": raw.get("description"),
        "applied": applied,
        "categoryOrder": _string_list(raw.get("categoryOrder")),
        "hiddenCategories": _string_list(raw.get("hiddenCategories")),
        "componentOrder": _string_list(raw.get("componentOrder")),
        "hiddenComponents": _string_list(raw.get("hiddenComponents")),
        "functionOrder": _string_list(raw.get("functionOrder")),
        "hiddenFunctions": _string_list(raw.get("hiddenFunctions")),
    }


def _normalize_layouts(raw_items: Any) -> List[Dict[str, Any]]:
    # 读出配置项，并保证最多只有一条处于应用中 - By AICode
    if not isinstance(raw_items, list):
        return []
    normalized: List[Dict[str, Any]] = []
    applied_used = False
    for raw in raw_items:
        want_applied = isinstance(raw, dict) and bool(raw.get("applied")) and not applied_used
        item = _layout_from_raw(raw, want_applied)
        if not item:
            continue
        if item["applied"]:
            applied_used = True
        normalized.append(item)
    return normalized


def _load_layouts() -> List[Dict[str, Any]]:
    # 读取并回写规范化后的添加栏配置 - By AICode
    path = _add_bar_layouts_conf_path()
    conf = _normalize_items_conf(_read_items_conf(path))
    items = _normalize_layouts(conf.get("items"))
    conf["items"] = items
    try:
        _write_items_conf(path, conf)
    except Exception as e:
        print(f"Failed to write to {path}: {e}")
    return items


def _layout_payload(input_data: "AddBarLayoutPayload", item_id: str, applied: bool) -> Dict[str, Any]:
    # 用请求体生成一条配置 - By AICode
    return {
        "id": item_id,
        "name": (input_data.name or "").strip(),
        "description": _clean_optional_text(input_data.description),
        "applied": applied,
        "categoryOrder": _string_list(input_data.categoryOrder),
        "hiddenCategories": _string_list(input_data.hiddenCategories),
        "componentOrder": _string_list(input_data.componentOrder),
        "hiddenComponents": _string_list(input_data.hiddenComponents),
        "functionOrder": _string_list(input_data.functionOrder),
        "hiddenFunctions": _string_list(input_data.hiddenFunctions),
    }


def _safe_image_suffix(filename: Optional[str]) -> str:
    ext = os.path.splitext(str(filename or "").lower())[1]
    if ext in (".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp", ".tiff", ".tif"):
        return ext
    return ".png"


def _extract_svg_dimension(value: Optional[str]) -> Optional[float]:
    if not value:
        return None
    matched = re.search(r"([0-9]+(?:\.[0-9]+)?)", str(value))
    if not matched:
        return None
    try:
        dim = float(matched.group(1))
    except Exception:
        return None
    if dim <= 0:
        return None
    return dim


def _ensure_svg_viewbox(svg: str) -> str:
    text = str(svg or "").strip()
    if not text:
        return text
    m = re.search(r"<svg\b[^>]*>", text, flags=re.IGNORECASE)
    if not m:
        return text
    svg_tag = m.group(0)
    if re.search(r"\bviewBox\s*=", svg_tag, flags=re.IGNORECASE):
        return text
    width_m = re.search(r'\bwidth\s*=\s*["\']([^"\']+)["\']', svg_tag, flags=re.IGNORECASE)
    height_m = re.search(r'\bheight\s*=\s*["\']([^"\']+)["\']', svg_tag, flags=re.IGNORECASE)
    width = _extract_svg_dimension(width_m.group(1) if width_m else None)
    height = _extract_svg_dimension(height_m.group(1) if height_m else None)
    if width is None or height is None:
        return text
    view_box = f' viewBox="0 0 {width:g} {height:g}"'
    if svg_tag.endswith("/>"):
        new_tag = svg_tag[:-2] + view_box + "/>"
    else:
        new_tag = svg_tag[:-1] + view_box + ">"
    return text[: m.start()] + new_tag + text[m.end() :]


def _convert_image_bytes_to_svg(image_bytes: bytes, filename: Optional[str] = None) -> Tuple[bool, str]:
    if not image_bytes:
        return False, "文件为空"
    try:
        import vtracer  # type: ignore
    except Exception:
        return False, "缺少 vtracer 依赖，请先安装：pip install vtracer"

    try:
        with tempfile.TemporaryDirectory(prefix="fatnotes_icon_") as temp_dir:
            input_path = os.path.join(temp_dir, f"input_image{_safe_image_suffix(filename)}")
            output_path = os.path.join(temp_dir, "output.svg")
            with open(input_path, "wb") as f:
                f.write(image_bytes)

            try:
                vtracer.convert_image_to_svg_py(
                    input_path,
                    output_path,
                    colormode="color",
                    hierarchical="stacked",
                    mode="spline",
                    filter_speckle=10,
                    color_precision=8,
                    layer_difference=32,
                    corner_threshold=30,
                    length_threshold=10.0,
                    max_iterations=10,
                    splice_threshold=45,
                    path_precision=8,
                )
            except BaseException as e:
                return False, f"图片转SVG失败: {e}"
            if not os.path.exists(output_path):
                return False, "图片转SVG失败"
            with open(output_path, "r", encoding="utf-8", errors="ignore") as f:
                svg = f.read().strip()
            if not svg:
                return False, "图片转SVG失败"
            return True, _ensure_svg_viewbox(svg)
    except Exception as e:
        return False, f"图片转SVG失败: {e}"


@componentConfApp.get("/validateRules/getAll", response_model=Resp)
def get_validate_rules():
    conf = _load_items_conf(_validate_rule_conf_path())
    return Resp.ok(conf.get("items", []))


@componentConfApp.post("/validateRules/add", response_model=Resp)
def add_validate_rule(input: CreateValidateRuleInput):
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.name_cannot_be_empty"))

    validate_fn = str(input.validateFn or "").strip()
    if not validate_fn:
        return Resp.fail(i18n_t("errors.validator_cannot_be_empty"))

    path = _validate_rule_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    if _name_exists(items, name, None):
        return Resp.fail(i18n_t("errors.name_already_exists"))

    item = ValidateRuleItem(
        id=uuid.uuid4().__str__(),
        name=name,
        description=input.description,
        errorMessage=input.errorMessage,
        validateFn=validate_fn,
    )
    items.append(item.dict())
    conf["items"] = items
    _write_items_conf(path, conf)
    return Resp.ok(item.dict())


@componentConfApp.post("/validateRules/edit", response_model=Resp)
def edit_validate_rule(input: UpdateValidateRuleInput):
    rule_id = (input.id or "").strip()
    if not rule_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _validate_rule_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    idx = next((i for i, it in enumerate(items) if it.get("id") == rule_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.rule_not_found"))

    current = dict(items[idx])

    next_name = current.get("name")
    if input.name is not None:
        next_name = (input.name or "").strip()
        if not next_name:
            return Resp.fail(i18n_t("errors.name_cannot_be_empty"))
        if _name_exists(items, str(next_name), rule_id):
            return Resp.fail(i18n_t("errors.name_already_exists"))

    next_desc = current.get("description")
    if input.description is not None:
        next_desc = input.description

    next_err = current.get("errorMessage")
    if input.errorMessage is not None:
        next_err = input.errorMessage

    next_fn = current.get("validateFn", "")
    if input.validateFn is not None:
        next_fn = str(input.validateFn or "").strip()
        if not next_fn:
            return Resp.fail(i18n_t("errors.validator_cannot_be_empty"))

    updated = ValidateRuleItem(
        id=rule_id,
        name=str(next_name or ""),
        description=next_desc,
        errorMessage=next_err,
        validateFn=str(next_fn or ""),
    )
    items[idx] = updated.dict()
    conf["items"] = items
    _write_items_conf(path, conf)
    return Resp.ok(updated.dict())


@componentConfApp.post("/validateRules/delete", response_model=Resp)
def delete_validate_rule(input: IdInput):
    rule_id = (input.id or "").strip()
    if not rule_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _validate_rule_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    next_items = [it for it in items if it.get("id") != rule_id]
    if len(next_items) == len(items):
        return Resp.fail(i18n_t("errors.rule_not_found"))
    conf["items"] = next_items
    _write_items_conf(path, conf)
    return Resp.ok()


@componentConfApp.get("/icons/getAll", response_model=Resp)
def get_icons():
    conf = _load_items_conf(_icons_conf_path())
    return Resp.ok(conf.get("items", []))


@componentConfApp.post("/icons/add", response_model=Resp)
def add_icon(input: CreateIconInput):
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.name_cannot_be_empty"))

    ok, icon_type = _validate_icon_type(input.iconType)
    if not ok:
        return Resp.fail(icon_type)

    icon_svg = input.icon

    path = _icons_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    if _name_exists(items, name, None):
        return Resp.fail(i18n_t("errors.name_already_exists"))

    item = IconItem(
        id=uuid.uuid4().__str__(),
        name=name,
        description=input.description,
        iconType=icon_type,
        icon=icon_svg,
    )
    items.append(item.dict())
    conf["items"] = items
    _write_items_conf(path, conf)
    return Resp.ok(item.dict())


@componentConfApp.post("/icons/edit", response_model=Resp)
def edit_icon(input: UpdateIconInput):
    icon_id = (input.id or "").strip()
    if not icon_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _icons_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    idx = next((i for i, it in enumerate(items) if it.get("id") == icon_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.icon_not_found"))

    current = dict(items[idx])

    next_name = current.get("name")
    if input.name is not None:
        next_name = (input.name or "").strip()
        if not next_name:
            return Resp.fail(i18n_t("errors.name_cannot_be_empty"))
        if _name_exists(items, str(next_name), icon_id):
            return Resp.fail(i18n_t("errors.name_already_exists"))

    next_desc = current.get("description")
    if input.description is not None:
        next_desc = input.description

    next_type = current.get("iconType", "builtin")
    if input.iconType is not None:
        ok, icon_type = _validate_icon_type(input.iconType)
        if not ok:
            return Resp.fail(icon_type)
        next_type = icon_type

    next_icon = current.get("icon")
    if input.icon is not None:
        next_icon = input.icon

    updated = IconItem(
        id=icon_id,
        name=str(next_name or ""),
        description=next_desc,
        iconType=str(next_type or "builtin"),
        icon=next_icon,
    )
    items[idx] = updated.dict()
    conf["items"] = items
    _write_items_conf(path, conf)
    return Resp.ok(updated.dict())


@componentConfApp.post("/icons/delete", response_model=Resp)
def delete_icon(input: IdInput):
    icon_id = (input.id or "").strip()
    if not icon_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _icons_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    next_items = [it for it in items if it.get("id") != icon_id]
    if len(next_items) == len(items):
        return Resp.fail(i18n_t("errors.icon_not_found"))
    conf["items"] = next_items
    _write_items_conf(path, conf)
    return Resp.ok()


@componentConfApp.post("/icons/ensureBuiltins", response_model=Resp)
def ensure_builtin_icons(input: EnsureBuiltinIconsInput):
    names = input.names or []
    cleaned: List[str] = []
    seen = set()
    for n in names:
        name = str(n or "").strip()
        if not name:
            continue
        if name in seen:
            continue
        seen.add(name)
        cleaned.append(name)

    path = _icons_conf_path()
    conf = _load_items_conf(path)
    items: List[Dict[str, Any]] = conf.get("items", [])
    if any(str(it.get("iconType") or "") == "builtin" for it in items):
        return Resp.ok({"didInit": False, "added": 0})

    next_items = list(items)
    added = 0
    for name in cleaned:
        if _name_exists(next_items, name, None):
            continue
        item = IconItem(
            id=uuid.uuid4().__str__(),
            name=name,
            description=None,
            iconType="builtin",
            icon=None,
        )
        next_items.append(item.dict())
        added += 1

    conf["items"] = next_items
    _write_items_conf(path, conf)
    return Resp.ok({"didInit": True, "added": added})


@componentConfApp.post("/icons/upload", response_model=Resp)
async def upload_icon_file(file: UploadFile = File(...)):
    filename = str(file.filename or "").lower()
    try:
        content = await file.read()
    except Exception:
        return Resp.fail(i18n_t("errors.failed_to_read_file"))

    if filename.endswith(".svg") or (file.content_type or "").lower() in (
        "image/svg+xml",
        "text/xml",
        "application/xml",
    ):
        try:
            svg_text = content.decode("utf-8", errors="ignore").strip()
        except Exception:
            return Resp.fail(i18n_t("errors.failed_to_parse_svg"))
        if not svg_text:
            return Resp.fail(i18n_t("errors.svg_content_is_empty"))
        return Resp.ok({"svg": _ensure_svg_viewbox(svg_text)})

    ok, svg_or_err = _convert_image_bytes_to_svg(content, filename)
    if not ok:
        return Resp.fail(svg_or_err)
    return Resp.ok({"svg": svg_or_err})


@componentConfApp.get("/addBarLayouts/getAll", response_model=Resp)
def get_add_bar_layouts():
    # 全部添加栏配置项 - By AICode
    return Resp.ok(_load_layouts())


@componentConfApp.post("/addBarLayouts/add", response_model=Resp)
def add_add_bar_layout(input: AddBarLayoutPayload):
    # 新增配置，默认不应用 - By AICode
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.name_cannot_be_empty"))

    path = _add_bar_layouts_conf_path()
    items = _load_layouts()
    if _name_exists(items, name, None):
        return Resp.fail(i18n_t("errors.name_already_exists"))

    item = _layout_payload(input, uuid.uuid4().__str__(), False)
    item["name"] = name
    items.append(item)
    _write_items_conf(path, {"items": items})
    return Resp.ok(item)


@componentConfApp.post("/addBarLayouts/edit", response_model=Resp)
def edit_add_bar_layout(input: UpdateAddBarLayoutInput):
    # 编辑配置内容，保留原来的应用状态 - By AICode
    layout_id = (input.id or "").strip()
    if not layout_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.name_cannot_be_empty"))

    path = _add_bar_layouts_conf_path()
    items = _load_layouts()
    idx = next((i for i, it in enumerate(items) if it.get("id") == layout_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.add_bar_layout_not_found"))
    if _name_exists(items, name, layout_id):
        return Resp.fail(i18n_t("errors.name_already_exists"))

    item = _layout_payload(input, layout_id, bool(items[idx].get("applied")))
    item["name"] = name
    items[idx] = item
    _write_items_conf(path, {"items": items})
    return Resp.ok(item)


@componentConfApp.post("/addBarLayouts/delete", response_model=Resp)
def delete_add_bar_layout(input: IdInput):
    # 删除配置项 - By AICode
    layout_id = (input.id or "").strip()
    if not layout_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _add_bar_layouts_conf_path()
    items = _load_layouts()
    next_items = [it for it in items if it.get("id") != layout_id]
    if len(next_items) == len(items):
        return Resp.fail(i18n_t("errors.add_bar_layout_not_found"))
    _write_items_conf(path, {"items": next_items})
    return Resp.ok()


@componentConfApp.post("/addBarLayouts/apply", response_model=Resp)
def apply_add_bar_layout(input: IdInput):
    # 应用一条配置，并取消其他配置的应用 - By AICode
    layout_id = (input.id or "").strip()
    if not layout_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _add_bar_layouts_conf_path()
    items = _load_layouts()
    found = False
    for it in items:
        if it.get("id") == layout_id:
            it["applied"] = True
            found = True
        else:
            it["applied"] = False
    if not found:
        return Resp.fail(i18n_t("errors.add_bar_layout_not_found"))
    _write_items_conf(path, {"items": items})
    return Resp.ok(items)


@componentConfApp.post("/addBarLayouts/unapply", response_model=Resp)
def unapply_add_bar_layout(input: IdInput):
    # 取消应用，添加栏回到默认展示 - By AICode
    layout_id = (input.id or "").strip()
    if not layout_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    path = _add_bar_layouts_conf_path()
    items = _load_layouts()
    found = False
    for it in items:
        if it.get("id") == layout_id:
            it["applied"] = False
            found = True
    if not found:
        return Resp.fail(i18n_t("errors.add_bar_layout_not_found"))
    _write_items_conf(path, {"items": items})
    return Resp.ok(items)

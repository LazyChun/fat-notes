import os
import time as pytime
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from d_types import Resp
from services import configService, fileService
from locales import t as i18n_t

systemDataApp = APIRouter()


class SystemVarItem(BaseModel):
    id: str
    name: str
    value: str = ""
    description: Optional[str] = None


class SystemTagItem(BaseModel):
    id: str
    name: str
    color: Optional[str] = None


class SystemMemberItem(BaseModel):
    id: str
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    tagIds: Optional[List[str]] = None


class SystemI18nTextValue(BaseModel):
    zh_CN: str = ""
    en_US: str = ""


class SystemI18nTextItem(BaseModel):
    id: str
    prefix: str
    text: SystemI18nTextValue
    tags: Optional[List[str]] = None
    createdAt: int
    updatedAt: int


class CreateVarInput(BaseModel):
    name: str
    value: str = ""
    description: Optional[str] = None


class UpdateVarInput(BaseModel):
    id: str
    name: Optional[str] = None
    value: Optional[str] = None
    description: Optional[str] = None


class CreateTagInput(BaseModel):
    name: str
    color: Optional[str] = None


class UpdateTagInput(BaseModel):
    id: str
    name: Optional[str] = None
    color: Optional[str] = None


class CreateMemberInput(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    tagIds: Optional[List[str]] = None


class UpdateMemberInput(BaseModel):
    id: str
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    tagIds: Optional[List[str]] = None


class CreateI18nTextInput(BaseModel):
    prefix: str
    text: SystemI18nTextValue
    tags: Optional[List[str]] = None


class UpdateI18nTextInput(BaseModel):
    id: str
    prefix: Optional[str] = None
    text: Optional[SystemI18nTextValue] = None
    tags: Optional[List[str]] = None


class IdInput(BaseModel):
    id: str


def _get_conf_path() -> str:
    return configService.get_system_data_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _normalize_conf(raw: Any) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        raw = {}
    variables = raw.get("variables", [])
    tags = raw.get("tags", [])
    members = raw.get("members", [])
    i18n_texts = raw.get("i18nTexts", [])
    if not isinstance(variables, list):
        variables = []
    if not isinstance(tags, list):
        tags = []
    if not isinstance(members, list):
        members = []
    if not isinstance(i18n_texts, list):
        i18n_texts = []
    normalized_i18n_texts: List[Dict[str, Any]] = []
    for it in i18n_texts:
        if not isinstance(it, dict):
            continue
        text_raw = it.get("text", {})
        text_obj = text_raw if isinstance(text_raw, dict) else {}
        zh_text = str(text_obj.get("zh_CN") or "")
        en_text = str(text_obj.get("en_US") or "")
        tags_raw = it.get("tags", [])
        item_tags = (
            [str(t).strip() for t in tags_raw if str(t).strip()]
            if isinstance(tags_raw, list)
            else []
        )
        created_at_raw = it.get("createdAt", 0)
        updated_at_raw = it.get("updatedAt", 0)
        try:
            created_at = int(created_at_raw or 0)
        except Exception:
            created_at = 0
        try:
            updated_at = int(updated_at_raw or 0)
        except Exception:
            updated_at = 0
        item_id = str(it.get("id") or "").strip()
        prefix = str(it.get("prefix") or "").strip()
        if not item_id or not prefix:
            continue
        normalized_i18n_texts.append(
            {
                "id": item_id,
                "prefix": prefix,
                "text": {"zh_CN": zh_text, "en_US": en_text},
                "tags": item_tags,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )
    return {
        "variables": variables,
        "tags": tags,
        "members": members,
        "i18nTexts": normalized_i18n_texts,
    }


def _read_conf_raw() -> Dict[str, Any]:
    path = _get_conf_path()
    try:
        return fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}


def _write_conf(conf: Dict[str, Any]) -> None:
    path = _get_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_conf(_read_conf_raw())
    try:
        _write_conf(conf)
    except Exception as e:
        print(f"Failed to write to system data conf: {e}")
    return conf


@systemDataApp.get("/getConf", response_model=Resp)
def get_conf():
    return Resp.ok(_load_conf())


@systemDataApp.get("/getVars", response_model=Resp)
def get_vars():
    conf = _load_conf()
    return Resp.ok(conf.get("variables", []))


@systemDataApp.get("/getTags", response_model=Resp)
def get_tags():
    conf = _load_conf()
    return Resp.ok(conf.get("tags", []))


@systemDataApp.get("/getMembers", response_model=Resp)
def get_members():
    conf = _load_conf()
    return Resp.ok(conf.get("members", []))


@systemDataApp.get("/getI18nTexts", response_model=Resp)
def get_i18n_texts():
    conf = _load_conf()
    return Resp.ok(conf.get("i18nTexts", []))


@systemDataApp.post("/addVar", response_model=Resp)
def add_var(input: CreateVarInput):
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.variable_name_cannot_be_empty"))
    conf = _load_conf()
    variables: List[Dict[str, Any]] = conf.get("variables", [])
    if any(str(v.get("name") or "").strip() == name for v in variables):
        return Resp.fail(i18n_t("errors.variable_name_already_exists"))

    item = SystemVarItem(
        id=uuid.uuid4().__str__(),
        name=name,
        value=str(input.value or ""),
        description=input.description,
    )
    variables.append(item.dict())
    conf["variables"] = variables
    _write_conf(conf)
    return Resp.ok(item.dict())


@systemDataApp.post("/editVar", response_model=Resp)
def edit_var(input: UpdateVarInput):
    var_id = (input.id or "").strip()
    if not var_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    variables: List[Dict[str, Any]] = conf.get("variables", [])
    idx = next((i for i, v in enumerate(variables) if v.get("id") == var_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.variable_not_found"))

    current = dict(variables[idx])
    next_name = current.get("name")
    if input.name is not None:
        next_name = (input.name or "").strip()
        if not next_name:
            return Resp.fail(i18n_t("errors.variable_name_cannot_be_empty"))
        if any(
            str(v.get("name") or "").strip() == next_name and v.get("id") != var_id
            for v in variables
        ):
            return Resp.fail(i18n_t("errors.variable_name_already_exists"))

    next_value = current.get("value", "")
    if input.value is not None:
        next_value = str(input.value or "")

    next_desc = current.get("description")
    if input.description is not None:
        next_desc = input.description

    updated = SystemVarItem(
        id=var_id,
        name=str(next_name or ""),
        value=str(next_value or ""),
        description=next_desc,
    )
    variables[idx] = updated.dict()
    conf["variables"] = variables
    _write_conf(conf)
    return Resp.ok(updated.dict())


@systemDataApp.post("/deleteVar", response_model=Resp)
def delete_var(input: IdInput):
    var_id = (input.id or "").strip()
    if not var_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    variables: List[Dict[str, Any]] = conf.get("variables", [])
    next_vars = [v for v in variables if v.get("id") != var_id]
    if len(next_vars) == len(variables):
        return Resp.fail(i18n_t("errors.variable_not_found"))
    conf["variables"] = next_vars
    _write_conf(conf)
    return Resp.ok()


@systemDataApp.post("/addTag", response_model=Resp)
def add_tag(input: CreateTagInput):
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.tag_name_cannot_be_empty"))
    conf = _load_conf()
    tags: List[Dict[str, Any]] = conf.get("tags", [])
    if any(str(t.get("name") or "").strip() == name for t in tags):
        return Resp.fail(i18n_t("errors.tag_name_already_exists"))

    next_color = (input.color or "").strip()
    item = SystemTagItem(
        id=uuid.uuid4().__str__(),
        name=name,
        color=next_color if next_color else "#1677ff",
    )
    tags.append(item.dict())
    conf["tags"] = tags
    _write_conf(conf)
    return Resp.ok(item.dict())


@systemDataApp.post("/editTag", response_model=Resp)
def edit_tag(input: UpdateTagInput):
    tag_id = (input.id or "").strip()
    if not tag_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    tags: List[Dict[str, Any]] = conf.get("tags", [])
    idx = next((i for i, t in enumerate(tags) if t.get("id") == tag_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.tag_not_found"))

    current = dict(tags[idx])
    next_name = current.get("name")
    if input.name is not None:
        next_name = (input.name or "").strip()
        if not next_name:
            return Resp.fail(i18n_t("errors.tag_name_cannot_be_empty"))
        if any(
            str(t.get("name") or "").strip() == next_name and t.get("id") != tag_id
            for t in tags
        ):
            return Resp.fail(i18n_t("errors.tag_name_already_exists"))

    next_color = current.get("color")
    if input.color is not None:
        c = (input.color or "").strip()
        next_color = c if c else None

    updated = SystemTagItem(id=tag_id, name=str(next_name or ""), color=next_color)
    tags[idx] = updated.dict()
    conf["tags"] = tags
    _write_conf(conf)
    return Resp.ok(updated.dict())


@systemDataApp.post("/deleteTag", response_model=Resp)
def delete_tag(input: IdInput):
    tag_id = (input.id or "").strip()
    if not tag_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    tags: List[Dict[str, Any]] = conf.get("tags", [])
    next_tags = [t for t in tags if t.get("id") != tag_id]
    if len(next_tags) == len(tags):
        return Resp.fail(i18n_t("errors.tag_not_found"))
    conf["tags"] = next_tags
    members: List[Dict[str, Any]] = conf.get("members", [])
    if isinstance(members, list) and len(members) > 0:
        for m in members:
            if not isinstance(m, dict):
                continue
            tag_ids = m.get("tagIds", [])
            if not isinstance(tag_ids, list):
                continue
            m["tagIds"] = [tid for tid in tag_ids if tid != tag_id]
        conf["members"] = members
    _write_conf(conf)
    return Resp.ok()


@systemDataApp.post("/addMember", response_model=Resp)
def add_member(input: CreateMemberInput):
    name = (input.name or "").strip()
    if not name:
        return Resp.fail(i18n_t("errors.member_name_cannot_be_empty"))
    conf = _load_conf()
    members: List[Dict[str, Any]] = conf.get("members", [])
    if any(str(m.get("name") or "").strip() == name for m in members):
        return Resp.fail(i18n_t("errors.member_name_already_exists"))

    tags: List[Dict[str, Any]] = conf.get("tags", [])
    valid_tag_ids = {str(t.get("id")) for t in tags if isinstance(t, dict) and t.get("id")}
    next_tag_ids = input.tagIds or []
    if not isinstance(next_tag_ids, list):
        next_tag_ids = []
    next_tag_ids = [
        str(tid).strip()
        for tid in next_tag_ids
        if str(tid).strip() and str(tid).strip() in valid_tag_ids
    ]

    item = SystemMemberItem(
        id=uuid.uuid4().__str__(),
        name=name,
        phone=(input.phone or "").strip() or None,
        email=(input.email or "").strip() or None,
        tagIds=next_tag_ids,
    )
    members.append(item.dict())
    conf["members"] = members
    _write_conf(conf)
    return Resp.ok(item.dict())


@systemDataApp.post("/editMember", response_model=Resp)
def edit_member(input: UpdateMemberInput):
    member_id = (input.id or "").strip()
    if not member_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    members: List[Dict[str, Any]] = conf.get("members", [])
    idx = next((i for i, m in enumerate(members) if m.get("id") == member_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.member_not_found"))

    current = dict(members[idx])
    next_name = current.get("name")
    if input.name is not None:
        next_name = (input.name or "").strip()
        if not next_name:
            return Resp.fail(i18n_t("errors.member_name_cannot_be_empty"))
        if any(
            str(m.get("name") or "").strip() == next_name and m.get("id") != member_id
            for m in members
        ):
            return Resp.fail(i18n_t("errors.member_name_already_exists"))

    next_phone = current.get("phone")
    if input.phone is not None:
        p = (input.phone or "").strip()
        next_phone = p if p else None

    next_email = current.get("email")
    if input.email is not None:
        e = (input.email or "").strip()
        next_email = e if e else None

    next_tag_ids = current.get("tagIds", [])
    if input.tagIds is not None:
        next_tag_ids = input.tagIds or []
        if not isinstance(next_tag_ids, list):
            next_tag_ids = []

    tags: List[Dict[str, Any]] = conf.get("tags", [])
    valid_tag_ids = {str(t.get("id")) for t in tags if isinstance(t, dict) and t.get("id")}
    if not isinstance(next_tag_ids, list):
        next_tag_ids = []
    next_tag_ids = [
        str(tid).strip()
        for tid in next_tag_ids
        if str(tid).strip() and str(tid).strip() in valid_tag_ids
    ]

    updated = SystemMemberItem(
        id=member_id,
        name=str(next_name or ""),
        phone=next_phone,
        email=next_email,
        tagIds=next_tag_ids,
    )
    members[idx] = updated.dict()
    conf["members"] = members
    _write_conf(conf)
    return Resp.ok(updated.dict())


@systemDataApp.post("/deleteMember", response_model=Resp)
def delete_member(input: IdInput):
    member_id = (input.id or "").strip()
    if not member_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    members: List[Dict[str, Any]] = conf.get("members", [])
    next_members = [m for m in members if m.get("id") != member_id]
    if len(next_members) == len(members):
        return Resp.fail(i18n_t("errors.member_not_found"))
    conf["members"] = next_members
    _write_conf(conf)
    return Resp.ok()


@systemDataApp.post("/addI18nText", response_model=Resp)
def add_i18n_text(input: CreateI18nTextInput):
    prefix = (input.prefix or "").strip()
    if not prefix:
        return Resp.fail(i18n_t("errors.prefix_cannot_be_empty"))
    zh_text = str(input.text.zh_CN or "").strip()
    en_text = str(input.text.en_US or "").strip()
    if not zh_text and not en_text:
        return Resp.fail(i18n_t("errors.text_content_cannot_be_empty"))

    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("i18nTexts", [])
    if any(str(it.get("prefix") or "").strip() == prefix for it in items):
        return Resp.fail(i18n_t("errors.prefix_already_exists"))
    now_ms = int(pytime.time() * 1000)
    tags = input.tags or []
    if not isinstance(tags, list):
        tags = []
    next_tags = [str(t).strip() for t in tags if str(t).strip()]
    item = SystemI18nTextItem(
        id=uuid.uuid4().__str__(),
        prefix=prefix,
        text=SystemI18nTextValue(zh_CN=zh_text, en_US=en_text),
        tags=next_tags,
        createdAt=now_ms,
        updatedAt=now_ms,
    )
    items.append(item.dict())
    conf["i18nTexts"] = items
    _write_conf(conf)
    return Resp.ok(item.dict())


@systemDataApp.post("/editI18nText", response_model=Resp)
def edit_i18n_text(input: UpdateI18nTextInput):
    item_id = (input.id or "").strip()
    if not item_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))

    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("i18nTexts", [])
    idx = next((i for i, it in enumerate(items) if it.get("id") == item_id), -1)
    if idx < 0:
        return Resp.fail(i18n_t("errors.translation_text_not_found"))

    current = dict(items[idx])
    next_prefix = str(current.get("prefix") or "").strip()
    if input.prefix is not None:
        next_prefix = (input.prefix or "").strip()
        if not next_prefix:
            return Resp.fail(i18n_t("errors.prefix_cannot_be_empty"))
    if any(
        i != idx and str(it.get("prefix") or "").strip() == next_prefix
        for i, it in enumerate(items)
    ):
        return Resp.fail(i18n_t("errors.prefix_already_exists"))

    next_text_raw = current.get("text", {})
    next_text_obj = next_text_raw if isinstance(next_text_raw, dict) else {}
    next_zh = str(next_text_obj.get("zh_CN") or "")
    next_en = str(next_text_obj.get("en_US") or "")
    if input.text is not None:
        next_zh = str(input.text.zh_CN or "").strip()
        next_en = str(input.text.en_US or "").strip()
    if not next_zh and not next_en:
        return Resp.fail(i18n_t("errors.text_content_cannot_be_empty"))

    next_tags = current.get("tags", [])
    if input.tags is not None:
        next_tags = input.tags or []
    if not isinstance(next_tags, list):
        next_tags = []
    next_tags = [str(t).strip() for t in next_tags if str(t).strip()]

    created_at_raw = current.get("createdAt", 0)
    try:
        created_at = int(created_at_raw or 0)
    except Exception:
        created_at = 0
    updated = SystemI18nTextItem(
        id=item_id,
        prefix=next_prefix,
        text=SystemI18nTextValue(zh_CN=next_zh, en_US=next_en),
        tags=next_tags,
        createdAt=created_at,
        updatedAt=int(pytime.time() * 1000),
    )
    items[idx] = updated.dict()
    conf["i18nTexts"] = items
    _write_conf(conf)
    return Resp.ok(updated.dict())


@systemDataApp.post("/deleteI18nText", response_model=Resp)
def delete_i18n_text(input: IdInput):
    item_id = (input.id or "").strip()
    if not item_id:
        return Resp.fail(i18n_t("errors.id_cannot_be_empty"))
    conf = _load_conf()
    items: List[Dict[str, Any]] = conf.get("i18nTexts", [])
    next_items = [it for it in items if it.get("id") != item_id]
    if len(next_items) == len(items):
        return Resp.fail(i18n_t("errors.translation_text_not_found"))
    conf["i18nTexts"] = next_items
    _write_conf(conf)
    return Resp.ok()

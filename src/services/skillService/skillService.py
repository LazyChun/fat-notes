# ai 技能服务

import os
import sys
import subprocess
import shutil
import base64
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from utils import id as idUtils
from locales import t as i18n_t

skillApp = APIRouter()


def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_skill_item(item: Any) -> Dict[str, Any]:
    if not isinstance(item, dict):
        return {}
    n = dict(item)
    if "id" in n and n["id"] is not None:
        n["id"] = str(n["id"])
    if "name" in n and n["name"] is not None:
        n["name"] = str(n["name"])
    if "description" in n and n["description"] is not None:
        n["description"] = str(n["description"])
    if "icon" in n and n["icon"] is not None:
        n["icon"] = str(n["icon"])
    if "enable" in n and n["enable"] is not None:
        n["enable"] = bool(n["enable"])

    tags = n.get("tags")
    n["tags"] = [str(t) for t in tags if t is not None] if isinstance(tags, list) else None

    langs = n.get("langs")
    n["langs"] = [str(t) for t in langs if t is not None] if isinstance(langs, list) else None

    if "createdAt" in n and n["createdAt"] is not None:
        n["createdAt"] = str(n["createdAt"])
    if "updatedAt" in n and n["updatedAt"] is not None:
        n["updatedAt"] = str(n["updatedAt"])

    skill_path = n.get("skillPath")
    if skill_path is not None:
        sp = str(skill_path).strip()
        n["skillPath"] = sp if sp else None

    return n


def _skills_root() -> str:
    return configService.get_skills_path()


def _effective_skill_path(skill_id: str, stored_path: Any) -> str:
    root = _skills_root()
    sp = str(stored_path or "").strip()
    if sp:
        return os.path.normpath(sp)
    return os.path.normpath(os.path.join(root, skill_id))


def _normalize_ai_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}
    skills = conf.get("skills")
    conf["skills"] = skills if isinstance(skills, list) else []
    return conf


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_ai_conf(_read_ai_conf_raw())
    conf["skills"] = [
        _normalize_skill_item(s) for s in conf.get("skills", []) if isinstance(s, dict)
    ]
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _normalize_ai_conf(conf)
    conf["skills"] = [
        _normalize_skill_item(s) for s in conf.get("skills", []) if isinstance(s, dict)
    ]
    _write_ai_conf(conf)


def _with_effective_path(item: Dict[str, Any]) -> Dict[str, Any]:
    sid = str(item.get("id") or "").strip()
    if not sid:
        return item
    n = dict(item)
    n["effectiveSkillPath"] = _effective_skill_path(sid, n.get("skillPath"))
    return n


def _find_skill_item(conf: Dict[str, Any], skill_id: str) -> Optional[Dict[str, Any]]:
    skills = conf.get("skills", [])
    if not isinstance(skills, list):
        return None
    return next((s for s in skills if isinstance(s, dict) and s.get("id") == skill_id), None)


def _ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def _safe_rel_path(rel_path: str) -> str:
    raw = str(rel_path or "").strip()
    raw = raw.replace("\\", "/")
    while raw.startswith("/"):
        raw = raw[1:]
    raw = os.path.normpath(raw)
    if raw in (".", ""):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    if os.path.isabs(raw):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    if ":" in raw:
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    parts = raw.split(os.sep)
    if any(p in ("..", "") for p in parts):
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    return raw


def _safe_join(root: str, rel_path: str) -> str:
    safe_rel = _safe_rel_path(rel_path)
    root_abs = os.path.abspath(root)
    target = os.path.abspath(os.path.join(root_abs, safe_rel))
    if os.path.commonpath([root_abs, target]) != root_abs:
        raise ValueError(i18n_t("errors.invalid_relative_path"))
    return target


def _open_path(target_path: str) -> None:
    if sys.platform == "win32":
        os.startfile(target_path)
    elif sys.platform == "darwin":
        subprocess.call(["open", target_path])
    else:
        subprocess.call(["xdg-open", target_path])


class SkillEnsureDirInput(BaseModel):
    id: str
    relPath: str
    open: Optional[bool] = False


class SkillEnsureFileInput(BaseModel):
    id: str
    relPath: str
    content: Optional[str] = None
    overwrite: Optional[bool] = False
    open: Optional[bool] = True


class SkillRelPathInput(BaseModel):
    id: str
    relPath: str


class SkillReadFileResp(BaseModel):
    relPath: str
    content: str


class SkillWriteFileInput(BaseModel):
    id: str
    relPath: str
    content: str


class SkillDeletePathInput(BaseModel):
    id: str
    relPath: str


class SkillRenamePathInput(BaseModel):
    id: str
    oldRelPath: str
    newRelPath: str


class SkillImportFileInput(BaseModel):
    id: str
    relPath: str
    fileName: str
    content: str  # Base64 encoded content



def _list_dir_tree(root: str, rel: str = "") -> List[Dict[str, Any]]:
    base = root if not rel else os.path.join(root, rel)
    try:
        entries = list(os.scandir(base))
    except FileNotFoundError:
        return []

    dirs: List[os.DirEntry] = []
    files: List[os.DirEntry] = []
    for e in entries:
        if e.name.startswith("."):
            continue
        try:
            if e.is_dir(follow_symlinks=False):
                dirs.append(e)
            else:
                files.append(e)
        except Exception:
            continue

    def _key(e: os.DirEntry) -> str:
        return e.name.lower()

    dirs.sort(key=_key)
    files.sort(key=_key)

    nodes: List[Dict[str, Any]] = []
    for e in dirs:
        child_rel = os.path.normpath(os.path.join(rel, e.name)) if rel else e.name
        nodes.append(
            {
                "name": e.name,
                "relPath": child_rel.replace("\\", "/"),
                "isDir": True,
                "children": _list_dir_tree(root, child_rel),
            }
        )
    for e in files:
        child_rel = os.path.normpath(os.path.join(rel, e.name)) if rel else e.name
        nodes.append(
            {
                "name": e.name,
                "relPath": child_rel.replace("\\", "/"),
                "isDir": False,
            }
        )
    return nodes


def _resolve_skill_root(skill_id: str) -> str:
    conf = _load_conf()
    item = _find_skill_item(conf, skill_id) or {"id": skill_id}
    skill_root = _effective_skill_path(skill_id, item.get("skillPath"))
    _ensure_dir(skill_root)
    return skill_root


@skillApp.get("/getSkills", response_model=Resp)
def get_skills():
    conf = _load_conf()
    items = [_with_effective_path(s) for s in conf.get("skills", []) if isinstance(s, dict)]
    return Resp.ok(items)


@skillApp.post("/addSkill", response_model=Resp)
def add_skill(input: Ai.SkillItem):
    conf = _load_conf()
    skills: List[Dict[str, Any]] = conf.get("skills", [])

    if any(s.get("id") == input.id for s in skills):
        return Resp.fail(i18n_t("errors.skill_already_exists"))

    item = _normalize_skill_item(input.model_dump())
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()
    if item.get("enable") is None:
        item["enable"] = True

    now = iso_now()
    item["createdAt"] = item.get("createdAt") or now
    item["updatedAt"] = now

    sid = str(item.get("id") or "").strip()
    if sid:
        effective = _effective_skill_path(sid, item.get("skillPath"))
        if str(item.get("skillPath") or "").strip() == "" or os.path.normpath(
            str(item.get("skillPath") or "")
        ) == effective:
            item["skillPath"] = None

    skills.append(item)
    conf["skills"] = skills
    _save_conf(conf)
    return Resp.ok(_with_effective_path(item))


@skillApp.post("/editSkill", response_model=Resp)
def edit_skill(input: Ai.SkillItem):
    conf = _load_conf()
    skills: List[Dict[str, Any]] = conf.get("skills", [])

    item = next((s for s in skills if s.get("id") == input.id), None)
    if not item:
        return Resp.fail(i18n_t("errors.skill_not_found"))

    next_item = _normalize_skill_item(input.model_dump())
    next_item["createdAt"] = item.get("createdAt") or next_item.get("createdAt") or iso_now()
    next_item["updatedAt"] = iso_now()

    sid = str(next_item.get("id") or "").strip()
    if sid:
        effective = _effective_skill_path(sid, next_item.get("skillPath"))
        if str(next_item.get("skillPath") or "").strip() == "" or os.path.normpath(
            str(next_item.get("skillPath") or "")
        ) == effective:
            next_item["skillPath"] = None

    for k, v in next_item.items():
        item[k] = v

    conf["skills"] = skills
    _save_conf(conf)
    return Resp.ok(_with_effective_path(item))


@skillApp.post("/deleteSkill", response_model=Resp)
def delete_skill(input: Ai.IdInput):
    conf = _load_conf()
    skills: List[Dict[str, Any]] = conf.get("skills", [])
    existed = next((s for s in skills if s.get("id") == input.id), None)
    if not existed:
        return Resp.fail(i18n_t("errors.skill_not_found"))
    conf["skills"] = [s for s in skills if s.get("id") != input.id]
    _save_conf(conf)
    return Resp.ok()


@skillApp.post("/reorderSkills", response_model=Resp)
def reorder_skills(input: Ai.IdListInput):
    conf = _load_conf()
    skills: List[Dict[str, Any]] = conf.get("skills", [])
    id_map = {s.get("id"): s for s in skills}
    new_items: List[Dict[str, Any]] = []
    for id in input.ids:
        if id in id_map:
            new_items.append(id_map[id])
            del id_map[id]
    for s in skills:
        if s.get("id") in id_map:
            new_items.append(s)
    conf["skills"] = new_items
    _save_conf(conf)
    return Resp.ok()


@skillApp.post("/openSkillFolder", response_model=Resp)
def open_skill_folder(input: Ai.IdInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    conf = _load_conf()
    item = _find_skill_item(conf, sid) or {"id": sid}
    skill_path = _effective_skill_path(sid, item.get("skillPath"))
    _ensure_dir(skill_path)
    _open_path(skill_path)
    return Resp.ok({"path": skill_path})


@skillApp.post("/ensureSkillDir", response_model=Resp)
def ensure_skill_dir(input: SkillEnsureDirInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    conf = _load_conf()
    item = _find_skill_item(conf, sid) or {"id": sid}
    skill_root = _effective_skill_path(sid, item.get("skillPath"))
    _ensure_dir(skill_root)
    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    _ensure_dir(target)
    if input.open:
        _open_path(target)
    return Resp.ok({"path": target})


@skillApp.post("/ensureSkillFile", response_model=Resp)
def ensure_skill_file(input: SkillEnsureFileInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    conf = _load_conf()
    item = _find_skill_item(conf, sid) or {"id": sid}
    skill_root = _effective_skill_path(sid, item.get("skillPath"))
    _ensure_dir(skill_root)

    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))

    parent = os.path.dirname(target)
    if parent:
        _ensure_dir(parent)

    existed = os.path.exists(target)
    if (not existed) or bool(input.overwrite):
        data = input.content if input.content is not None else ""
        try:
            with open(target, "w", encoding="utf-8") as f:
                f.write(str(data))
        except Exception:
            return Resp.fail(i18n_t("errors.write_failed"))

    if input.open:
        try:
            _open_path(target)
        except Exception:
            return Resp.fail(i18n_t("errors.failed_to_open"))

    return Resp.ok({"path": target, "existed": existed})


@skillApp.post("/listSkillFs", response_model=Resp)
def list_skill_fs(input: Ai.IdInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    nodes = _list_dir_tree(skill_root)
    return Resp.ok({"root": skill_root, "nodes": nodes})


import mimetypes

@skillApp.post("/readSkillFile", response_model=Resp)
def read_skill_file(input: SkillRelPathInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target) or os.path.isdir(target):
        return Resp.fail(i18n_t("errors.file_not_found"))
    
    mime_type, _ = mimetypes.guess_type(target)
    is_image = mime_type and mime_type.startswith("image")

    try:
        if is_image:
            with open(target, "rb") as f:
                raw_b64 = base64.b64encode(f.read()).decode("utf-8")
                content = f"data:{mime_type};base64,{raw_b64}"
        else:
            with open(target, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
    except Exception:
        return Resp.fail(i18n_t("errors.read_failed"))
    return Resp.ok({"relPath": input.relPath, "content": content})


@skillApp.post("/writeSkillFile", response_model=Resp)
def write_skill_file(input: SkillWriteFileInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    parent = os.path.dirname(target)
    if parent:
        _ensure_dir(parent)
    try:
        with open(target, "w", encoding="utf-8") as f:
            f.write(str(input.content))
    except Exception:
        return Resp.fail(i18n_t("errors.write_failed"))
    return Resp.ok({"relPath": input.relPath})


@skillApp.post("/deleteSkillPath", response_model=Resp)
def delete_skill_path(input: SkillDeletePathInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target):
        return Resp.ok()
    try:
        if os.path.isdir(target):
            shutil.rmtree(target)
        else:
            os.remove(target)
    except Exception:
        return Resp.fail(i18n_t("errors.delete_failed"))
    return Resp.ok()


@skillApp.post("/renameSkillPath", response_model=Resp)
def rename_skill_path(input: SkillRenamePathInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    try:
        src = _safe_join(skill_root, input.oldRelPath)
        dst = _safe_join(skill_root, input.newRelPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(src):
        return Resp.fail(i18n_t("errors.path_not_found"))
    if os.path.exists(dst):
        return Resp.fail(i18n_t("errors.target_already_exists"))
    parent = os.path.dirname(dst)
    if parent:
        _ensure_dir(parent)
    try:
        os.rename(src, dst)
    except Exception:
        return Resp.fail(i18n_t("errors.rename_failed"))
    return Resp.ok({"oldRelPath": input.oldRelPath, "newRelPath": input.newRelPath})


@skillApp.post("/importSkillFile", response_model=Resp)
def import_skill_file(input: SkillImportFileInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    
    rel_dir = str(input.relPath or "").strip()
    file_name = str(input.fileName or "").strip()
    if not file_name:
        return Resp.fail(i18n_t("errors.file_name_cannot_be_empty"))

    full_rel = os.path.join(rel_dir, file_name)

    try:
        target_file = _safe_join(skill_root, full_rel)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    
    target_dir = os.path.dirname(target_file)
    _ensure_dir(target_dir)

    try:
        content = base64.b64decode(input.content)
        with open(target_file, "wb") as f:
            f.write(content)
    except Exception:
        return Resp.fail(i18n_t("errors.write_failed"))
    
    rel_path = os.path.relpath(target_file, skill_root).replace("\\", "/")
    return Resp.ok({"relPath": rel_path})


@skillApp.post("/openSkillPathInExplorer", response_model=Resp)
def open_skill_path_in_explorer(input: SkillRelPathInput):
    sid = str(input.id or "").strip()
    if not sid:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    skill_root = _resolve_skill_root(sid)
    try:
        target = _safe_join(skill_root, input.relPath)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_path"))
    if not os.path.exists(target):
        return Resp.fail(i18n_t("errors.path_not_found"))
    _open_path(target)
    return Resp.ok()

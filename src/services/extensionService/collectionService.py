"""插件集合：把目录里的插件、高级插件、Skill、功能、工作流和 MCP 编成一组，安装时一并装上。"""

import json
import os
import re
import sqlite3
import threading
import time
import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from pydantic import BaseModel, Field

from d_types import ExtensionInput, Resp
from locales import t as i18n_t
from services import configService, fileService
from services.searchService.pinyinMatch import pinyin_hit
from services.extensionService.extensionInstallService import (
    _read_install_info,
    _upsert_install_info,
    get_install_info_path,
    get_install_path,
    install_extension,
    uninstall_extension,
)

MEMBER_TYPES = (
    "app",
    "bespokePlugin",
    "skill",
    "func",
    "workFlow",
    "mcpTool",
    "mcpServer",
)
_MAX_ITEMS = 100
_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$")
_lock = threading.Lock()


class CollectionItemInput(BaseModel):
    id: str
    type: str
    name: Optional[str] = None


class SaveCollectionInput(BaseModel):
    id: Optional[str] = None
    name: str
    description: Optional[str] = None
    items: List[CollectionItemInput] = Field(default_factory=list)


class CollectionIdInput(BaseModel):
    id: str
    source: Optional[str] = None


def _now() -> int:
    return int(time.time())


def _safe_text(value: Any) -> str:
    return str(value or "").strip()


def _collections_root() -> str:
    return configService.get_extension_collections_path()


def _authored_root() -> str:
    path = os.path.normpath(os.path.join(_collections_root(), "authored"))
    os.makedirs(path, exist_ok=True)
    return path


def _is_inside(parent_path: str, candidate_path: str) -> bool:
    parent = os.path.abspath(parent_path)
    candidate = os.path.abspath(candidate_path)
    try:
        return os.path.commonpath([parent, candidate]) == parent
    except Exception:
        return False


def _require_collection_id(collection_id: str) -> str:
    text = _safe_text(collection_id)
    if not text or not _ID_RE.fullmatch(text) or text in (".", ".."):
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_item_invalid", detail=text or "id"))
    return text


def _authored_file(collection_id: str) -> str:
    root = _authored_root()
    folder = os.path.normpath(os.path.join(root, collection_id))
    if not _is_inside(root, folder):
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_item_invalid", detail=collection_id))
    return os.path.normpath(os.path.join(folder, "collection.json"))


def _marker_file(collection_id: str) -> str:
    install_root = get_install_path("collection")
    folder = os.path.normpath(os.path.join(install_root, "remote", collection_id))
    if not _is_inside(install_root, folder):
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_item_invalid", detail=collection_id))
    return os.path.normpath(os.path.join(folder, "collection.json"))


def _read_json_file(path: str) -> Optional[Dict[str, Any]]:
    if not os.path.isfile(path):
        return None
    try:
        data = fileService.read_json_to_dict(path, True)
    except Exception:
        return None
    if isinstance(data, dict):
        return data
    return None


def _write_json_file(path: str, payload: Dict[str, Any]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, payload)


def _normalize_items(raw: Any) -> List[Dict[str, str]]:
    if not isinstance(raw, list):
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_item_invalid", detail="items"))
    if len(raw) > _MAX_ITEMS:
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_item_invalid", detail="items"))
    items: List[Dict[str, str]] = []
    seen = set()
    for index, item in enumerate(raw):
        if isinstance(item, CollectionItemInput):
            data = item.model_dump()
        elif isinstance(item, dict):
            data = item
        else:
            raise HTTPException(
                status_code=400,
                detail=i18n_t("errors.collection_item_invalid", detail=f"items[{index}]"),
            )
        item_id = _safe_text(data.get("id"))
        item_type = _safe_text(data.get("type"))
        item_name = _safe_text(data.get("name"))[:80]
        if item_type not in MEMBER_TYPES or not _ID_RE.fullmatch(item_id):
            raise HTTPException(
                status_code=400,
                detail=i18n_t("errors.collection_item_invalid", detail=f"items[{index}]"),
            )
        key = f"{item_type}:{item_id}"
        if key in seen:
            continue
        seen.add(key)
        items.append({"id": item_id, "type": item_type, "name": item_name})
    return items


def _public_collection(data: Dict[str, Any]) -> Dict[str, Any]:
    items = data.get("items") if isinstance(data.get("items"), list) else []
    return {
        "id": _safe_text(data.get("id")),
        "name": _safe_text(data.get("name")),
        "description": _safe_text(data.get("description")),
        "items": items,
        "itemCount": len(items),
        "createdAt": int(data.get("createdAt") or 0),
        "updatedAt": int(data.get("updatedAt") or 0),
    }


def list_collections():
    root = _authored_root()
    result: List[Dict[str, Any]] = []
    try:
        names = os.listdir(root)
    except OSError:
        names = []
    for name in names:
        path = _authored_file(name) if _ID_RE.fullmatch(name) else ""
        if not path:
            continue
        data = _read_json_file(path)
        if not data:
            continue
        data["id"] = _safe_text(data.get("id")) or name
        result.append(_public_collection(data))
    result.sort(key=lambda item: (-int(item.get("updatedAt") or 0), str(item.get("name") or "")))
    return Resp.ok(result)


def get_collection(collection_id: str):
    cid = _require_collection_id(collection_id)
    data = _read_json_file(_authored_file(cid))
    if not data:
        raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
    data["id"] = cid
    return Resp.ok(_public_collection(data))


def create_collection(body: SaveCollectionInput):
    name = _safe_text(body.name)
    if not name or len(name) > 80:
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_name_cannot_be_empty"))
    description = _safe_text(body.description)[:2000]
    items = _normalize_items(body.items)
    cid = str(uuid.uuid4())
    now = _now()
    payload = {
        "id": cid,
        "name": name,
        "description": description,
        "items": items,
        "createdAt": now,
        "updatedAt": now,
    }
    with _lock:
        _write_json_file(_authored_file(cid), payload)
    return Resp.ok(_public_collection(payload))


def update_collection(body: SaveCollectionInput):
    cid = _require_collection_id(body.id or "")
    name = _safe_text(body.name)
    if not name or len(name) > 80:
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_name_cannot_be_empty"))
    description = _safe_text(body.description)[:2000]
    items = _normalize_items(body.items)
    with _lock:
        current = _read_json_file(_authored_file(cid))
        if not current:
            raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
        current["id"] = cid
        current["name"] = name
        current["description"] = description
        current["items"] = items
        current["updatedAt"] = _now()
        if not current.get("createdAt"):
            current["createdAt"] = current["updatedAt"]
        _write_json_file(_authored_file(cid), current)
    return Resp.ok(_public_collection(current))


def _feature_id(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not slug or not slug[0].isalnum():
        return "main"
    return slug[:64]


def _collection_funcs(data: Dict[str, Any]) -> Dict[str, Any]:
    name = _safe_text(data.get("name")) or "collection"
    description = _safe_text(data.get("description")) or name
    version = _safe_text(data.get("version")) or "0.0.1"
    return {
        "schemaVersion": 1,
        "id": _safe_text(data.get("id")),
        "type": "collection",
        "name": name[:80],
        "description": description[:2000],
        "version": version,
        "items": data.get("items") or [],
        "features": [
            {
                "id": _feature_id(name),
                "name": name[:80],
                "description": description[:2000],
                "match": re.escape(name)[:256] or "collection",
            }
        ],
    }


def build_collection(collection_id: str):
    from utils.extensionCatalog.buildExport import BuildExportError
    from utils.extensionCatalog.exportDirStore import export_if_configured

    cid = _require_collection_id(collection_id)
    data = _read_json_file(_authored_file(cid))
    if not data:
        raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
    data["id"] = cid
    items = _parse_items_json(data.get("items"))
    if not items:
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_has_no_items"))
    data["items"] = items
    package_dir = os.path.normpath(os.path.join(_collections_root(), "local", cid))
    os.makedirs(package_dir, exist_ok=True)
    funcs = _collection_funcs(data)
    funcs_path = os.path.join(package_dir, "funcs.json")
    _write_json_file(funcs_path, funcs)
    _write_json_file(os.path.join(package_dir, "collection.json"), data)
    try:
        export_info = export_if_configured(
            extension_type="collection",
            extension_id=cid,
            name=str(funcs["name"]),
            version=str(funcs["version"]),
            description=str(funcs["description"]),
            package_dir=package_dir,
            funcs_candidates=[funcs_path],
        )
    except BuildExportError as exc:
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.failed_to_export_build_result", detail=str(exc)),
        )
    return Resp.ok({"success": True, "export": export_info})


def delete_collection(collection_id: str):
    cid = _require_collection_id(collection_id)
    path = _authored_file(cid)
    folder = os.path.dirname(path)
    if not os.path.isdir(folder):
        raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
    fileService.remove(folder, True)
    return Resp.ok({"id": cid, "deleted": True})


def _sqlite_path() -> str:
    return os.path.normpath(os.path.join(configService.get_queries_path(), "extension.sqlite"))


def _parse_items_json(raw: Any) -> List[Dict[str, str]]:
    if isinstance(raw, list):
        data = raw
    else:
        text = _safe_text(raw)
        if not text:
            return []
        try:
            data = json.loads(text)
        except Exception:
            return []
    if not isinstance(data, list):
        return []
    items: List[Dict[str, str]] = []
    seen = set()
    for item in data:
        if not isinstance(item, dict):
            continue
        item_id = _safe_text(item.get("id"))
        item_type = _safe_text(item.get("type"))
        if item_type not in MEMBER_TYPES or not item_id:
            continue
        key = f"{item_type}:{item_id}"
        if key in seen:
            continue
        seen.add(key)
        items.append({"id": item_id, "type": item_type, "name": _safe_text(item.get("name"))[:80]})
    return items


def _read_index(path: str) -> List[Dict[str, Any]]:
    if not path or not os.path.isfile(path):
        return []
    try:
        data = fileService.read_json_to_dict(path, True)
    except Exception:
        return []
    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]
    return []


def _candidate_row(item: Dict[str, Any], item_type: str, keyword: str) -> Optional[Dict[str, str]]:
    item_id = _safe_text(item.get("id"))
    name = _safe_text(item.get("name") or item.get("title"))
    description = _safe_text(item.get("description"))
    if not item_id or not name:
        return None
    if keyword:
        if not (
            pinyin_hit(name, keyword)
            or pinyin_hit(description, keyword)
            or pinyin_hit(item_id, keyword)
        ):
            return None
    return {
        "id": item_id,
        "type": item_type,
        "name": name[:80],
        "description": description[:200],
        "version": _safe_text(item.get("version")),
    }


def list_collection_candidates(keyword: str = ""):
    """可选成员只来自用户自己创建的扩展，不读 FatHub 目录。"""
    from services.extensionService.bespokePluginService import (
        _read_json_list,
        _src_index_path,
    )
    from services.extensionService.extensionService import (
        _apps_index_path,
        _mcp_servers_index_path,
        _mcp_tools_index_path,
        _skills_index_path,
    )
    from services.flowService.flowService import get_flows
    from services.funcService.funcService import _resolve_funcs_index_path

    keyword_text = _safe_text(keyword)
    sources: Dict[str, List[Dict[str, Any]]] = {
        "app": _read_index(_apps_index_path()),
        "bespokePlugin": _read_json_list(_src_index_path()),
        "skill": _read_index(_skills_index_path()),
        "func": _read_index(_resolve_funcs_index_path()),
        "workFlow": [item for item in (get_flows() or []) if isinstance(item, dict)],
        "mcpTool": _read_index(_mcp_tools_index_path()),
        "mcpServer": _read_index(_mcp_servers_index_path()),
    }
    groups: Dict[str, List[Dict[str, str]]] = {}
    for item_type in MEMBER_TYPES:
        rows: List[Dict[str, str]] = []
        for item in sources.get(item_type) or []:
            row = _candidate_row(item, item_type, keyword_text)
            if row:
                rows.append(row)
            if len(rows) >= 200:
                break
        rows.sort(key=lambda item: item["name"].lower())
        groups[item_type] = rows
    return Resp.ok({"groups": groups})


def _lookup_member(extension_id: str) -> Dict[str, str]:
    empty = {
        "extension_id": "",
        "extension_type": "",
        "extension_name": "",
        "extension_description": "",
        "version": "",
        "version_id": "",
        "download_url": "",
        "fallback_download_url": "",
        "code": "",
        "release_tag": "",
        "github_repo": "",
        "gitee_repo": "",
        "github_download_url": "",
        "gitee_download_url": "",
    }
    sqlite_path = _sqlite_path()
    if not extension_id or not os.path.isfile(sqlite_path):
        return empty
    conn = None
    try:
        conn = sqlite3.connect(sqlite_path)
        columns = {str(row[1] or "") for row in conn.execute("pragma table_info(extension_search_exports)")}
        selected = [name for name in empty.keys() if name in columns or name == "extension_id"]
        selected = [name for name in dict.fromkeys(selected) if name in columns]
        if "extension_id" not in selected:
            return empty
        row = conn.execute(
            f"select {', '.join(selected)} from extension_search_exports where extension_id = ?",
            (extension_id,),
        ).fetchone()
        if not row:
            return empty
        found = dict(empty)
        for index, name in enumerate(selected):
            found[name] = _safe_text(row[index])
        return found
    except Exception as exc:
        print(f"[collection] 读取成员目录行失败: {exc}")
        return empty
    finally:
        if conn:
            conn.close()


def _lookup_collection_row(collection_id: str) -> Dict[str, Any]:
    sqlite_path = _sqlite_path()
    if not os.path.isfile(sqlite_path):
        return {}
    conn = None
    try:
        conn = sqlite3.connect(sqlite_path)
        conn.row_factory = sqlite3.Row
        columns = {str(row[1] or "") for row in conn.execute("pragma table_info(extension_search_exports)")}
        wanted = [
            "extension_id",
            "extension_type",
            "extension_name",
            "extension_description",
            "version",
            "version_id",
            "items_json",
        ]
        selected = [name for name in wanted if name in columns]
        if "extension_id" not in selected:
            return {}
        row = conn.execute(
            f"select {', '.join(selected)} from extension_search_exports where extension_id = ?",
            (collection_id,),
        ).fetchone()
        if not row:
            return {}
        data = {name: row[name] for name in selected}
        if _safe_text(data.get("extension_type")) != "collection":
            return {}
        return data
    except Exception as exc:
        print(f"[collection] 读取集合目录行失败: {exc}")
        return {}
    finally:
        if conn:
            conn.close()


def _collection_items(collection_id: str, source: str) -> Dict[str, Any]:
    source_text = _safe_text(source) or "local"
    if source_text == "local":
        data = _read_json_file(_authored_file(collection_id))
        if not data:
            raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
        return {
            "id": collection_id,
            "name": _safe_text(data.get("name")) or collection_id,
            "description": _safe_text(data.get("description")),
            "version": "1.0.0",
            "items": _parse_items_json(data.get("items")),
            "source": "local",
        }
    row = _lookup_collection_row(collection_id)
    if not row:
        raise HTTPException(status_code=404, detail=i18n_t("errors.collection_not_found"))
    version = _safe_text(row.get("version")) or _safe_text(row.get("version_id")) or "0.0.0"
    return {
        "id": collection_id,
        "name": _safe_text(row.get("extension_name")) or collection_id,
        "description": _safe_text(row.get("extension_description")),
        "version": version,
        "items": _parse_items_json(row.get("items_json")),
        "source": "catalog",
    }


def _error_text(exc: Exception) -> str:
    if isinstance(exc, HTTPException):
        detail = exc.detail
        if isinstance(detail, str):
            return detail
        return str(detail)
    return str(exc)


def _install_one(item: Dict[str, str]) -> Dict[str, Any]:
    item_id = item["id"]
    item_type = item["type"]
    catalog = _lookup_member(item_id)
    if not catalog.get("extension_id"):
        return {
            "id": item_id,
            "type": item_type,
            "name": item.get("name") or item_id,
            "ok": False,
            "error": i18n_t("errors.plugin_not_found"),
        }
    catalog_type = catalog.get("extension_type") or item_type
    if catalog_type != item_type:
        return {
            "id": item_id,
            "type": item_type,
            "name": catalog.get("extension_name") or item.get("name") or item_id,
            "ok": False,
            "error": i18n_t("errors.collection_item_invalid", detail=item_id),
        }
    version = catalog.get("version") or catalog.get("version_id") or "0.0.0"
    try:
        install_extension(
            ExtensionInput.IntallExtensionInput(
                extensionName=catalog.get("extension_name") or item.get("name") or item_id,
                extensionDescription=catalog.get("extension_description") or "",
                extensionType=catalog_type,
                extensionId=item_id,
                downloadUrl=catalog.get("download_url") or "",
                fallbackDownloadUrl=catalog.get("fallback_download_url") or "",
                versionId=catalog.get("version_id") or version,
                version=version,
            )
        )
    except Exception as exc:
        return {
            "id": item_id,
            "type": item_type,
            "name": catalog.get("extension_name") or item.get("name") or item_id,
            "ok": False,
            "error": _error_text(exc),
        }
    return {
        "id": item_id,
        "type": item_type,
        "name": catalog.get("extension_name") or item.get("name") or item_id,
        "ok": True,
        "error": "",
    }


def _write_install_marker(meta: Dict[str, Any]) -> str:
    collection_id = str(meta["id"])
    marker = _marker_file(collection_id)
    _write_json_file(
        marker,
        {
            "id": collection_id,
            "name": meta.get("name") or collection_id,
            "version": meta.get("version") or "",
            "source": meta.get("source") or "",
            "items": meta.get("items") or [],
        },
    )
    _upsert_install_info(
        get_install_info_path("collection"),
        collection_id,
        "collection",
        str(meta.get("version") or ""),
        str(meta.get("version") or ""),
        os.path.dirname(marker),
    )
    return os.path.dirname(marker)


def install_collection(collection_id: str, source: str = "local"):
    cid = _require_collection_id(collection_id)
    meta = _collection_items(cid, source)
    items = meta.get("items") or []
    if not items:
        raise HTTPException(status_code=400, detail=i18n_t("errors.collection_has_no_items"))
    results = [_install_one(item) for item in items]
    installed = len([item for item in results if item.get("ok")])
    failed = len(results) - installed
    install_path = ""
    if installed > 0:
        install_path = _write_install_marker(meta)
    return Resp.ok(
        {
            "success": installed > 0,
            "complete": failed == 0,
            "collectionId": cid,
            "extensionId": cid,
            "extensionType": "collection",
            "version": meta.get("version") or "",
            "installPath": install_path,
            "installed": installed,
            "failed": failed,
            "results": results,
        }
    )


def _installed_collection_items(collection_id: str) -> List[Dict[str, str]]:
    marker = _read_json_file(_marker_file(collection_id))
    if marker:
        return _parse_items_json(marker.get("items"))
    authored = _read_json_file(_authored_file(collection_id))
    if authored:
        return _parse_items_json(authored.get("items"))
    return []


def _remove_installed_collection(collection_id: str) -> None:
    items = _installed_collection_items(collection_id)
    for item in items:
        try:
            uninstall_extension(
                ExtensionInput.UninstallExtensionInput(
                    extensionType=item["type"],
                    extensionId=item["id"],
                )
            )
        except HTTPException as exc:
            if exc.status_code != 404:
                print(f"[collection] 卸载成员失败 {item['id']}: {exc.detail}")
        except Exception as exc:
            print(f"[collection] 卸载成员失败 {item['id']}: {exc}")
    try:
        install_info = _read_install_info(get_install_info_path("collection"))
    except Exception:
        install_info = []
    installed = any(_safe_text(item.get("extensionId")) == collection_id for item in install_info)
    marker_exists = os.path.isfile(_marker_file(collection_id))
    if not installed and not marker_exists:
        return
    try:
        uninstall_extension(
            ExtensionInput.UninstallExtensionInput(
                extensionType="collection",
                extensionId=collection_id,
            )
        )
    except HTTPException as exc:
        if exc.status_code != 404:
            raise


def uninstall_collection(collection_id: str):
    cid = _require_collection_id(collection_id)
    _remove_installed_collection(cid)
    return Resp.ok(
        {
            "success": True,
            "collectionId": cid,
            "extensionId": cid,
            "extensionType": "collection",
        }
    )

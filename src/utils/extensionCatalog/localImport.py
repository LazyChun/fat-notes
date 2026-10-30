"""把本地 zip 登记进扩展目录，并在 extension.sqlite 被整库替换后写回。

目录更新会用远程文件覆盖 queries/extension.sqlite。本地导入的记录因此不能只活在这张库里：
清单写在 queries/local_extensions.json，安装包放在 queries/local_packages/。
每条记录的 catalog_source 为 local。覆盖完成后按这份清单把行插回去。
若本地 id 与目录里的远程行相同，先记下远程行，移除本地导入时再放回去。
"""

import hashlib
import json
import os
import re
import shutil
import sqlite3
import tempfile
import threading
import time
import zipfile
from typing import Any, Dict, List, Optional

from utils.extensionCatalog.buildExport import normalize_version
from utils.extensionCatalog.repoPageUrl import GITEE_HOST, GITHUB_HOST, safe_repo_page_url

CATALOG_SOURCE_LOCAL = "local"
STORE_NAME = "local_extensions.json"
PACKAGES_DIR_NAME = "local_packages"
LOCAL_URL_PREFIX = "local-package://"

EXTENSION_TYPES = (
    "app",
    "skill",
    "bespokePlugin",
    "mcpTool",
    "mcpServer",
    "func",
    "workFlow",
    "collection",
)

MEMBER_TYPES = (
    "app",
    "skill",
    "bespokePlugin",
    "mcpTool",
    "mcpServer",
    "func",
    "workFlow",
)

_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$")
_COLUMN_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
_lock = threading.Lock()

_SCHEMA = """
CREATE TABLE IF NOT EXISTS extension_search_exports (
  extension_id            TEXT PRIMARY KEY,
  extension_type          TEXT NOT NULL,
  extension_name          TEXT NOT NULL,
  extension_description   TEXT NOT NULL,
  extension_short_desc    TEXT,
  extension_icon_url      TEXT,
  extension_category_id   TEXT,
  extension_status        TEXT NOT NULL,
  extension_keywords      TEXT,
  extension_created_at    INTEGER NOT NULL,
  extension_updated_at    INTEGER NOT NULL,
  version_id              TEXT NOT NULL,
  version                 TEXT NOT NULL,
  version_status          TEXT NOT NULL,
  release_notes           TEXT,
  release_tag             TEXT NOT NULL,
  version_published_at    INTEGER NOT NULL,
  download_url            TEXT NOT NULL,
  package_file            TEXT,
  code                    TEXT,
  fallback_download_url   TEXT,
  github_repo             TEXT,
  gitee_repo              TEXT,
  github_download_url     TEXT,
  gitee_download_url      TEXT,
  github_url              TEXT,
  gitee_url               TEXT,
  feature_match           TEXT,
  features_json           TEXT NOT NULL,
  engines                 TEXT,
  source_funcs_sha        TEXT,
  catalog_updated_at      INTEGER NOT NULL,
  catalog_source          TEXT NOT NULL DEFAULT '',
  items_json              TEXT NOT NULL DEFAULT '[]',
  tags_json               TEXT NOT NULL DEFAULT '[]',
  security_level          TEXT NOT NULL DEFAULT 'normal'
);
"""


class LocalImportError(Exception):
    def __init__(self, code: str, detail: str = ""):
        super().__init__(detail or code)
        self.code = code
        self.detail = detail


def import_local_zip(queries_dir: str, zip_path: str) -> Dict[str, Any]:
    source = os.path.abspath(os.path.expanduser(str(zip_path or "").strip()))
    if not source or not os.path.isfile(source) or not zipfile.is_zipfile(source):
        raise LocalImportError("zip_invalid")
    manifest = _read_manifest(source)
    extension_id = str(manifest["id"])
    with _lock:
        items = _read_items(queries_dir)
        previous = _find_item(items, extension_id)
        previous_row = previous.get("row") if isinstance(previous, dict) else None
        if not isinstance(previous_row, dict):
            previous_row = None
        row = _build_row(manifest, previous_row)
        package_rel = _store_package(queries_dir, extension_id, source)
        sqlite_path = os.path.join(queries_dir, "extension.sqlite")
        displaced = previous.get("displaced") if isinstance(previous, dict) else None
        captured = _capture_remote_row(sqlite_path, extension_id)
        if captured is not None:
            displaced = captured
        item = {
            "extensionId": extension_id,
            "packageRel": package_rel,
            "row": row,
            "displaced": displaced if isinstance(displaced, dict) else None,
        }
        items = [entry for entry in items if entry.get("extensionId") != extension_id]
        items.append(item)
        _write_items(queries_dir, items)
        _upsert_sqlite_row(sqlite_path, row, CATALOG_SOURCE_LOCAL)
    return {
        "extensionId": extension_id,
        "extensionType": row["extension_type"],
        "name": row["extension_name"],
        "version": row["version"],
        "catalogSource": CATALOG_SOURCE_LOCAL,
    }


def remove_local_import(queries_dir: str, extension_id: str) -> None:
    ext_id = str(extension_id or "").strip()
    if not ext_id:
        raise LocalImportError("not_found")
    with _lock:
        items = _read_items(queries_dir)
        target = _find_item(items, ext_id)
        if target is None:
            raise LocalImportError("not_found")
        sqlite_path = os.path.join(queries_dir, "extension.sqlite")
        _delete_local_row(sqlite_path, ext_id)
        displaced = target.get("displaced")
        if isinstance(displaced, dict) and str(displaced.get("extension_id") or "").strip() == ext_id:
            _upsert_sqlite_row(sqlite_path, displaced, "")
        remained = [entry for entry in items if entry.get("extensionId") != ext_id]
        _write_items(queries_dir, remained)
        _delete_package(queries_dir, str(target.get("packageRel") or ""))


def restore_local_extensions(queries_dir: str, sqlite_path: str) -> int:
    """目录库覆盖之后，把本地导入行按 catalog_source=local 写回。"""
    if not sqlite_path or not os.path.isfile(sqlite_path):
        return 0
    with _lock:
        try:
            items = _read_items(queries_dir)
        except LocalImportError:
            return 0
        if not items:
            return 0
        changed = False
        for item in items:
            row = item.get("row")
            if not isinstance(row, dict):
                continue
            extension_id = str(row.get("extension_id") or "").strip()
            if not extension_id:
                continue
            captured = _capture_remote_row(sqlite_path, extension_id)
            if captured is not None:
                item["displaced"] = captured
                changed = True
            _upsert_sqlite_row(sqlite_path, row, CATALOG_SOURCE_LOCAL)
        if changed:
            _write_items(queries_dir, items)
        return len(items)


def is_local_import(queries_dir: str, extension_id: str) -> bool:
    ext_id = str(extension_id or "").strip()
    if not ext_id:
        return False
    with _lock:
        try:
            items = _read_items(queries_dir)
        except LocalImportError:
            return False
    return _find_item(items, ext_id) is not None


def local_package_path(queries_dir: str, extension_id: str) -> str:
    ext_id = str(extension_id or "").strip()
    if not ext_id:
        return ""
    with _lock:
        try:
            items = _read_items(queries_dir)
        except LocalImportError:
            return ""
        item = _find_item(items, ext_id)
    if item is None:
        return ""
    return _resolve_package(queries_dir, str(item.get("packageRel") or ""))


def _read_manifest(zip_path: str) -> Dict[str, Any]:
    try:
        archive = zipfile.ZipFile(zip_path, "r")
    except zipfile.BadZipFile as exc:
        raise LocalImportError("zip_invalid") from exc
    with archive:
        funcs_text = _pick_member_text(archive, "funcs.json")
        plugin_text = _pick_member_text(archive, "plugin.json")
    funcs = _parse_object(funcs_text, "funcs.json") if funcs_text is not None else None
    plugin = _parse_object(plugin_text, "plugin.json") if plugin_text is not None else None
    if funcs is None and plugin is None:
        raise LocalImportError("manifest_missing")
    if funcs is None:
        funcs = _manifest_from_plugin(plugin or {})
    return _normalize_manifest(funcs, plugin or {})


def _manifest_from_plugin(plugin: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "schemaVersion": 1,
        "id": plugin.get("id"),
        "type": "bespokePlugin",
        "name": plugin.get("name"),
        "description": plugin.get("description"),
        "version": plugin.get("version"),
    }


def _normalize_manifest(funcs: Dict[str, Any], plugin: Dict[str, Any]) -> Dict[str, Any]:
    schema = funcs.get("schemaVersion", 1)
    try:
        schema_ok = int(schema) == 1
    except (TypeError, ValueError):
        schema_ok = False
    if not schema_ok:
        raise LocalImportError("manifest_invalid", "schemaVersion")
    extension_id = str(funcs.get("id") or "").strip()
    if not _ID_RE.fullmatch(extension_id):
        raise LocalImportError("id_invalid")
    extension_type = str(funcs.get("type") or "").strip()
    if extension_type not in EXTENSION_TYPES:
        raise LocalImportError("type_invalid", extension_type or "empty")
    name = str(funcs.get("name") or "").strip()
    if not name:
        raise LocalImportError("manifest_invalid", "name")
    description = str(funcs.get("description") or "").strip() or name
    version_raw = str(funcs.get("version") or plugin.get("version") or "").strip()
    features = _normalize_features(funcs.get("features"), name, description)
    keywords = _normalize_keywords(funcs.get("keywords"))
    engines = _normalize_engines(funcs.get("engines"))
    icon = str(funcs.get("icon") or "").strip()
    if not icon.lower().startswith(("http://", "https://")):
        icon = ""
    short_desc = str(funcs.get("shortDesc") or "").strip() or description[:120]
    category = str(funcs.get("category") or "").strip()
    code = str(funcs.get("code") or "").strip()
    return {
        "id": extension_id,
        "type": extension_type,
        "name": name[:80],
        "description": description[:2000],
        "shortDesc": short_desc[:120],
        "version": normalize_version(version_raw),
        "category": category[:64],
        "keywords": keywords,
        "features": features,
        "engines": engines[:80],
        "icon": icon,
        "code": code[:80],
        "githubUrl": safe_repo_page_url(funcs.get("githubUrl"), GITHUB_HOST),
        "giteeUrl": safe_repo_page_url(funcs.get("giteeUrl"), GITEE_HOST),
        "items": _normalize_collection_items(funcs.get("items"), extension_type),
        "funcsSha": hashlib.sha256(
            json.dumps(funcs, ensure_ascii=False, sort_keys=True).encode("utf-8")
        ).hexdigest(),
    }


def _normalize_collection_items(raw: Any, extension_type: str) -> List[Dict[str, str]]:
    if extension_type != "collection" or not isinstance(raw, list):
        return []
    items: List[Dict[str, str]] = []
    seen = set()
    for item in raw[:100]:
        if not isinstance(item, dict):
            continue
        item_id = str(item.get("id") or "").strip()
        item_type = str(item.get("type") or "").strip()
        if item_type not in MEMBER_TYPES or not _ID_RE.fullmatch(item_id):
            continue
        key = f"{item_type}:{item_id}"
        if key in seen:
            continue
        seen.add(key)
        items.append(
            {
                "id": item_id,
                "type": item_type,
                "name": str(item.get("name") or "").strip()[:80],
            }
        )
    return items


def _normalize_features(raw: Any, name: str, description: str) -> List[Dict[str, str]]:
    features: List[Dict[str, str]] = []
    if isinstance(raw, list):
        for index, item in enumerate(raw[:50]):
            if not isinstance(item, dict):
                continue
            feature_name = str(item.get("name") or "").strip() or name
            feature_desc = str(item.get("description") or "").strip() or description
            feature_id = str(item.get("id") or "").strip() or f"feature-{index + 1}"
            match = str(item.get("match") or "").strip() or re.escape(feature_name)[:256]
            if not feature_name or len(match) > 256:
                continue
            features.append(
                {
                    "id": feature_id[:64],
                    "name": feature_name[:80],
                    "description": feature_desc[:2000],
                    "match": match,
                }
            )
    if features:
        return features
    return [
        {
            "id": "main",
            "name": name[:80],
            "description": description[:2000],
            "match": re.escape(name)[:256] or "extension",
        }
    ]


def _normalize_keywords(raw: Any) -> List[str]:
    if not isinstance(raw, list):
        return []
    keywords: List[str] = []
    for item in raw:
        text = str(item or "").strip()
        if not text:
            continue
        keywords.append(text[:32])
        if len(keywords) >= 20:
            break
    return keywords


def _normalize_engines(raw: Any) -> str:
    if isinstance(raw, dict):
        return str(raw.get("fat-notes") or "").strip()
    if isinstance(raw, str):
        return raw.strip()
    return ""


def _feature_match(features: List[Dict[str, str]]) -> str:
    parts: List[str] = []
    for feature in features:
        pattern = str(feature.get("match") or "").strip()
        if not pattern:
            continue
        try:
            re.compile(pattern, re.IGNORECASE)
        except re.error:
            continue
        parts.append(f"(?:{pattern})")
    text = "|".join(parts)
    if len(text) > 4000:
        return ""
    return text


def _build_row(manifest: Dict[str, Any], previous: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    now = int(time.time())
    created = now
    if isinstance(previous, dict):
        try:
            created = int(previous.get("extension_created_at") or now)
        except (TypeError, ValueError):
            created = now
    extension_id = str(manifest["id"])
    version = str(manifest["version"])
    features = manifest["features"]
    return {
        "extension_id": extension_id,
        "extension_type": manifest["type"],
        "extension_name": manifest["name"],
        "extension_description": manifest["description"],
        "extension_short_desc": manifest["shortDesc"],
        "extension_icon_url": manifest["icon"],
        "extension_category_id": manifest["category"],
        "extension_status": "published",
        "extension_keywords": json.dumps(manifest["keywords"], ensure_ascii=False),
        "extension_created_at": created,
        "extension_updated_at": now,
        "version_id": version,
        "version": version,
        "version_status": "latest",
        "release_notes": "",
        "release_tag": version,
        "version_published_at": now,
        "download_url": f"{LOCAL_URL_PREFIX}{extension_id}",
        "package_file": f"{extension_id}.zip",
        "code": manifest["code"],
        "fallback_download_url": "",
        "github_repo": "",
        "gitee_repo": "",
        "github_download_url": "",
        "gitee_download_url": "",
        "github_url": manifest.get("githubUrl") or "",
        "gitee_url": manifest.get("giteeUrl") or "",
        "feature_match": _feature_match(features),
        "features_json": json.dumps(features, ensure_ascii=False),
        "items_json": json.dumps(manifest.get("items") or [], ensure_ascii=False),
        "engines": manifest["engines"],
        "source_funcs_sha": manifest["funcsSha"],
        "catalog_updated_at": now,
        "catalog_source": CATALOG_SOURCE_LOCAL,
    }


def _parse_object(text: str, label: str) -> Dict[str, Any]:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise LocalImportError("manifest_invalid", label) from exc
    if not isinstance(data, dict):
        raise LocalImportError("manifest_invalid", label)
    return data


def _pick_member_text(archive: zipfile.ZipFile, filename: str) -> Optional[str]:
    found: List[zipfile.ZipInfo] = []
    for info in archive.infolist():
        if info.is_dir():
            continue
        norm = info.filename.replace("\\", "/").lstrip("/")
        if not _safe_zip_name(norm):
            continue
        parts = [part for part in norm.split("/") if part and part != "."]
        if not parts or parts[-1] != filename or len(parts) > 2:
            continue
        found.append(info)
    if not found:
        return None
    found.sort(key=lambda info: info.filename.count("/"))
    info = found[0]
    if info.file_size > 1_000_000:
        raise LocalImportError("manifest_invalid", filename)
    try:
        return archive.read(info).decode("utf-8-sig")
    except UnicodeError as exc:
        raise LocalImportError("manifest_invalid", filename) from exc


def _safe_zip_name(name: str) -> bool:
    parts = [part for part in name.split("/") if part and part != "."]
    return bool(parts) and all(part != ".." for part in parts)


def _store_package(queries_dir: str, extension_id: str, source: str) -> str:
    packages_dir = os.path.join(queries_dir, PACKAGES_DIR_NAME)
    os.makedirs(packages_dir, exist_ok=True)
    dest = os.path.join(packages_dir, f"{extension_id}.zip")
    tmp_file = ""
    try:
        fd, tmp_file = tempfile.mkstemp(suffix=".zip", dir=packages_dir)
        os.close(fd)
        shutil.copyfile(source, tmp_file)
        os.replace(tmp_file, dest)
        tmp_file = ""
    finally:
        if tmp_file and os.path.exists(tmp_file):
            try:
                os.remove(tmp_file)
            except OSError:
                pass
    return f"{PACKAGES_DIR_NAME}/{extension_id}.zip"


def _resolve_package(queries_dir: str, package_rel: str) -> str:
    rel = str(package_rel or "").replace("\\", "/").strip()
    if not rel or rel.startswith("/") or ".." in rel.split("/"):
        return ""
    packages_dir = os.path.abspath(os.path.join(queries_dir, PACKAGES_DIR_NAME))
    path = os.path.abspath(os.path.join(queries_dir, rel))
    if not _is_inside(packages_dir, path) or not os.path.isfile(path):
        return ""
    return path


def _delete_package(queries_dir: str, package_rel: str) -> None:
    path = _resolve_package(queries_dir, package_rel)
    if path and os.path.isfile(path):
        try:
            os.remove(path)
        except OSError:
            pass


def _is_inside(parent: str, child: str) -> bool:
    parent_abs = os.path.normcase(os.path.abspath(parent))
    child_abs = os.path.normcase(os.path.abspath(child))
    try:
        return os.path.commonpath([parent_abs, child_abs]) == parent_abs
    except ValueError:
        return False


def _store_path(queries_dir: str) -> str:
    return os.path.join(queries_dir, STORE_NAME)


def _read_items(queries_dir: str) -> List[Dict[str, Any]]:
    path = _store_path(queries_dir)
    if not os.path.isfile(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, json.JSONDecodeError, UnicodeError) as exc:
        raise LocalImportError("store_unreadable") from exc
    if not isinstance(data, dict):
        raise LocalImportError("store_unreadable")
    items = data.get("items")
    if not isinstance(items, list):
        return []
    return [item for item in items if isinstance(item, dict)]


def _write_items(queries_dir: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(queries_dir, exist_ok=True)
    path = _store_path(queries_dir)
    payload = {"items": items}
    tmp_file = ""
    try:
        fd, tmp_file = tempfile.mkstemp(suffix=".json", dir=queries_dir)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
        os.replace(tmp_file, path)
        tmp_file = ""
    finally:
        if tmp_file and os.path.exists(tmp_file):
            try:
                os.remove(tmp_file)
            except OSError:
                pass


def _find_item(items: List[Dict[str, Any]], extension_id: str) -> Optional[Dict[str, Any]]:
    for item in items:
        if str(item.get("extensionId") or "") == extension_id:
            return item
    return None


def _connect(sqlite_path: str) -> sqlite3.Connection:
    os.makedirs(os.path.dirname(os.path.abspath(sqlite_path)) or ".", exist_ok=True)
    conn = sqlite3.connect(sqlite_path)
    conn.row_factory = sqlite3.Row
    _ensure_table(conn)
    return conn


def _ensure_table(conn: sqlite3.Connection) -> None:
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'extension_search_exports'"
    ).fetchone()
    if row is None:
        conn.executescript(_SCHEMA)
        return
    columns = {str(item[1] or "") for item in conn.execute("pragma table_info(extension_search_exports)")}
    if "catalog_source" not in columns:
        conn.execute(
            "ALTER TABLE extension_search_exports ADD COLUMN catalog_source TEXT NOT NULL DEFAULT ''"
        )
    if "items_json" not in columns:
        conn.execute(
            "ALTER TABLE extension_search_exports ADD COLUMN items_json TEXT NOT NULL DEFAULT '[]'"
        )
    if "tags_json" not in columns:
        conn.execute(
            "ALTER TABLE extension_search_exports ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]'"
        )
    if "security_level" not in columns:
        conn.execute(
            "ALTER TABLE extension_search_exports ADD COLUMN security_level TEXT NOT NULL DEFAULT 'normal'"
        )
    if "github_url" not in columns:
        conn.execute("ALTER TABLE extension_search_exports ADD COLUMN github_url TEXT")
    if "gitee_url" not in columns:
        conn.execute("ALTER TABLE extension_search_exports ADD COLUMN gitee_url TEXT")


def _capture_remote_row(sqlite_path: str, extension_id: str) -> Optional[Dict[str, Any]]:
    if not os.path.isfile(sqlite_path):
        return None
    conn = _connect(sqlite_path)
    try:
        row = _fetch_row(conn, extension_id)
    finally:
        conn.close()
    if row is None or str(row.get("catalog_source") or "").strip() == CATALOG_SOURCE_LOCAL:
        return None
    return row


def _fetch_row(conn: sqlite3.Connection, extension_id: str) -> Optional[Dict[str, Any]]:
    found = conn.execute(
        "SELECT * FROM extension_search_exports WHERE extension_id = ?",
        (extension_id,),
    ).fetchone()
    if found is None:
        return None
    return {str(key): found[key] for key in found.keys()}


def _delete_local_row(sqlite_path: str, extension_id: str) -> None:
    if not os.path.isfile(sqlite_path):
        return
    conn = _connect(sqlite_path)
    try:
        columns = {str(item[1] or "") for item in conn.execute("pragma table_info(extension_search_exports)")}
        if "catalog_source" in columns:
            conn.execute(
                "DELETE FROM extension_search_exports WHERE extension_id = ? AND catalog_source = ?",
                (extension_id, CATALOG_SOURCE_LOCAL),
            )
        conn.commit()
    finally:
        conn.close()


def _upsert_sqlite_row(sqlite_path: str, row: Dict[str, Any], catalog_source: str) -> None:
    conn = _connect(sqlite_path)
    try:
        info = list(conn.execute("pragma table_info(extension_search_exports)"))
        payload: Dict[str, Any] = {}
        for column in info:
            name = str(column[1] or "")
            if not _COLUMN_RE.fullmatch(name):
                continue
            notnull = int(column[3] or 0) == 1
            default = column[4]
            coltype = str(column[2] or "").upper()
            if name == "catalog_source":
                payload[name] = catalog_source
                continue
            if name in row and row[name] is not None:
                payload[name] = row[name]
                continue
            if notnull and default is None:
                payload[name] = 0 if "INT" in coltype else ""
        names = list(payload.keys())
        if "extension_id" not in names:
            raise LocalImportError("manifest_invalid", "extension_id")
        sql = (
            f"INSERT OR REPLACE INTO extension_search_exports ({', '.join(names)}) "
            f"VALUES ({', '.join(['?'] * len(names))})"
        )
        conn.execute(sql, [payload[name] for name in names])
        conn.commit()
    finally:
        conn.close()

import json
import os
import sqlite3
import threading
import time
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from d_types import Resp
from services import configService
from services.searchService.globalSearchService import globalSearchApp
from services.searchService.contentSearchService import contentSearchApp
from services.searchService.catalogClient import refresh_extension_catalog
from services.searchService.extensionFeatureMatch import keyword_hit, match_extension_features
from services.searchService.pinyinMatch import looks_like_latin_query, pinyin_hit
from utils.extensionCatalog.releaseUrl import urls_for_build_code
from utils.extensionCatalog.repoPageUrl import GITEE_HOST, GITHUB_HOST, safe_repo_page_url
from utils.extensionCatalog.semver import satisfies
from locales import t as i18n_t

searchApp = APIRouter()
searchApp.include_router(globalSearchApp)
searchApp.include_router(contentSearchApp)



_FETCH_INTERVAL_SECONDS = 6 * 60 * 60
_last_fetch_ts = 0.0
_fetch_lock = threading.Lock()


def get_fathub_queries(force: bool = False):
    global _last_fetch_ts
    now = time.time()
    with _fetch_lock:
        if not force and now - _last_fetch_ts < _FETCH_INTERVAL_SECONDS:
            return True
        _last_fetch_ts = now

    try:
        catalog = configService.get_extension_catalog_config()
        return refresh_extension_catalog(
            queries_dir=configService.get_queries_path(),
            prefer=catalog["prefer"],
            github_repo=catalog["github_repo"],
            gitee_repo=catalog["gitee_repo"],
            force=force,
        )
    except Exception as e:
        print(f"[get_fathub_queries] 执行失败: {e}")
        return False

def refresh_queries():
    return get_fathub_queries()


class MatchExtensionFeaturesInput(BaseModel):
    query: str = ""
    limit: int = Field(default=8, ge=1, le=50)


class RefreshQueriesInput(BaseModel):
    force: bool = False


@searchApp.post("/refreshQueries")
def refresh_queries_api(body: Optional[RefreshQueriesInput] = None):
    force = bool(body.force) if body else False
    ok = get_fathub_queries(force=force)
    if ok:
        return Resp.ok({"refreshed": True})
    return Resp.fail(i18n_t("errors.failed_to_refresh_queries"))


def _installed_extension_ids() -> set:
    from services.extensionService.extensionInstallService import (
        _read_install_info,
        get_install_info_path,
    )

    installed = set()
    for extension_type in (
        "app",
        "skill",
        "bespokePlugin",
        "mcpTool",
        "mcpServer",
        "func",
        "workFlow",
        "collection",
    ):
        try:
            install_info_path = get_install_info_path(extension_type)
        except ValueError:
            continue
        for item in _read_install_info(install_info_path):
            extension_id = str(item.get("extensionId") or "").strip()
            if extension_id:
                installed.add(extension_id)
    return installed


@searchApp.post("/matchExtensionFeatures")
def match_extension_features_api(body: MatchExtensionFeaturesInput):
    get_fathub_queries()
    from services.searchService.globalSearchService import _match_text

    sqlite_path = os.path.normpath(
        os.path.join(configService.get_queries_path(), "extension.sqlite")
    )
    items = match_extension_features(
        sqlite_path,
        body.query,
        body.limit,
        _installed_extension_ids(),
        _match_text,
    )
    return Resp.ok({"items": items})


def _safe_int(value: Any, default_value: int) -> int:
    try:
        return int(value)
    except Exception:
        return default_value


def _extension_columns(cur: sqlite3.Cursor) -> set:
    column_names = set()
    for row in cur.execute("pragma table_info(extension_search_exports)").fetchall():
        col_name = ""
        try:
            col_name = str(row["name"] or "").strip()
        except Exception:
            try:
                col_name = str(row[1] or "").strip()
            except Exception:
                col_name = ""
        if col_name:
            column_names.add(col_name)
    return column_names


def _sqlite_json_enabled(cur: sqlite3.Cursor) -> bool:
    try:
        cur.execute("select json_valid('[]')").fetchone()
        return True
    except Exception:
        return False


_SECURITY_LEVELS = {"safe", "fairly_safe", "normal", "mild_risk", "dangerous"}


def _normalize_security(raw: Any) -> str:
    level = str(raw or "").strip()
    if level in _SECURITY_LEVELS:
        return level
    return "normal"


def _parse_catalog_tags(raw: Any) -> List[Dict[str, str]]:
    text = str(raw or "").strip()
    if not text:
        return []
    try:
        data = json.loads(text)
    except Exception:
        return []
    if not isinstance(data, list):
        return []
    tags: List[Dict[str, str]] = []
    seen = set()
    for item in data:
        tag_id = ""
        name = ""
        if isinstance(item, dict):
            name = str(item.get("name") or "").strip()
            tag_id = str(item.get("id") or name).strip()
        elif isinstance(item, str):
            name = item.strip()
            tag_id = name
        if not name or tag_id in seen:
            continue
        seen.add(tag_id)
        tags.append({"id": tag_id, "name": name})
    return tags


def _parse_items_json(raw: Any) -> List[Dict[str, str]]:
    text = str(raw or "").strip()
    if not text:
        return []
    try:
        data = json.loads(text)
    except Exception:
        return []
    if not isinstance(data, list):
        return []
    items: List[Dict[str, str]] = []
    for item in data:
        if not isinstance(item, dict):
            continue
        item_id = str(item.get("id") or "").strip()
        item_type = str(item.get("type") or "").strip()
        if not item_id or not item_type:
            continue
        items.append(
            {
                "id": item_id,
                "type": item_type,
                "name": str(item.get("name") or "").strip(),
            }
        )
    return items


def _build_empty_query_result(page: int, page_size: int) -> Dict[str, Any]:
    return {
        "items": [],
        "total": 0,
        "page": page,
        "pageSize": page_size,
        "hasMore": False,
        "categories": [],
        "statuses": [],
    }


def _extension_row_keyword_hit(row: Dict[str, Any], keyword: str, has_keywords: bool) -> bool:
    if pinyin_hit(str(row.get("extension_name") or ""), keyword):
        return True
    if pinyin_hit(str(row.get("extension_description") or ""), keyword):
        return True
    if pinyin_hit(str(row.get("extension_short_desc") or ""), keyword):
        return True
    if pinyin_hit(str(row.get("extension_id") or ""), keyword):
        return True
    if has_keywords and keyword_hit(row.get("extension_keywords"), keyword):
        return True
    return False


def _query_extensions_by_type(
    extension_type: str,
    item_prefix: str,
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    get_fathub_queries()
    queries_dir = configService.get_queries_path()
    extension_sqlite = os.path.normpath(os.path.join(queries_dir, "extension.sqlite"))
    page_no = max(_safe_int(page, 1), 1)
    page_size = max(min(_safe_int(pageSize, 30), 100), 1)
    if not os.path.exists(extension_sqlite):
        return Resp.ok(_build_empty_query_result(page_no, page_size))

    offset = (page_no - 1) * page_size

    keyword_text = str(keyword or "").strip()
    category_text = str(category or "").strip()
    status_text = str(status or "").strip()
    type_text = str(extension_type or "").strip()
    if not type_text:
        return Resp.fail(i18n_t("errors.extension_type_cannot_be_empty"))

    # Latin/pinyin keywords: SQL LIKE cannot match Chinese names — filter in Python.
    use_python_pinyin = bool(keyword_text) and looks_like_latin_query(keyword_text)

    where_clauses: List[str] = ["extension_type = ?"]
    where_params: List[Any] = [type_text]

    keyword_clause_index = -1
    like_text = ""
    if keyword_text and not use_python_pinyin:
        keyword_clause_index = len(where_clauses)
        where_clauses.append(
            "("
            "extension_name like ? "
            "or extension_description like ? "
            "or extension_short_desc like ? "
            "or extension_id like ?"
            ")"
        )
        like_text = f"%{keyword_text}%"
        where_params.extend([like_text, like_text, like_text, like_text])
    if category_text:
        where_clauses.append("extension_category_id = ?")
        where_params.append(category_text)
    if status_text:
        where_clauses.append("extension_status = ?")
        where_params.append(status_text)

    id_key = f"{item_prefix}Id"
    name_key = f"{item_prefix}Name"
    slug_key = f"{item_prefix}Slug"
    description_key = f"{item_prefix}Description"
    icon_key = f"{item_prefix}Icon"
    category_key = f"{item_prefix}Category"
    status_key = f"{item_prefix}Status"
    version_key = f"{item_prefix}Version"
    created_at_key = f"{item_prefix}CreatedAt"
    updated_at_key = f"{item_prefix}UpdatedAt"

    conn: Optional[sqlite3.Connection] = None
    try:
        conn = sqlite3.connect(extension_sqlite)
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()
        column_names = _extension_columns(cur)
        app_version = configService.get_app_version()
        if (
            keyword_text
            and not use_python_pinyin
            and keyword_clause_index >= 0
            and "extension_keywords" in column_names
            and _sqlite_json_enabled(cur)
        ):
            clause = where_clauses[keyword_clause_index]
            where_clauses[keyword_clause_index] = (
                clause[:-1]
                + " or (json_valid(extension_keywords) and exists ("
                "select 1 from json_each(extension_keywords) je "
                "where cast(je.value as text) like ?)))"
            )
            where_params.insert(5, like_text)
        if "extension_status" in column_names and not status_text:
            where_clauses.append("coalesce(extension_status, 'published') != 'yanked'")
        where_sql = " where " + " and ".join(where_clauses)

        optional_select = ""
        if "fallback_download_url" in column_names:
            optional_select += ", fallback_download_url"
        if "engines" in column_names:
            optional_select += ", engines"
        if "package_file" in column_names:
            optional_select += ", package_file"
        if "code" in column_names:
            optional_select += ", code"
        if "release_tag" in column_names:
            optional_select += ", release_tag"
        if "github_repo" in column_names:
            optional_select += ", github_repo"
        if "gitee_repo" in column_names:
            optional_select += ", gitee_repo"
        if "github_url" in column_names:
            optional_select += ", github_url"
        if "gitee_url" in column_names:
            optional_select += ", gitee_url"
        if "catalog_source" in column_names:
            optional_select += ", catalog_source"
        if "items_json" in column_names:
            optional_select += ", items_json"
        if "tags_json" in column_names:
            optional_select += ", tags_json"
        if "security_level" in column_names:
            optional_select += ", security_level"
        if use_python_pinyin:
            if "extension_short_desc" in column_names:
                optional_select += ", extension_short_desc"
            if "extension_keywords" in column_names:
                optional_select += ", extension_keywords"

        select_sql = (
            "select "
            "extension_id, extension_name, extension_description, extension_icon_url, "
            "extension_category_id, extension_status, extension_created_at, extension_updated_at, "
            "version_id, version, version_status, release_notes, "
            "download_url,"
            "version_published_at"
            f"{optional_select} "
            "from extension_search_exports"
            f"{where_sql} "
            "order by extension_updated_at desc, extension_created_at desc, extension_name asc"
        )

        if use_python_pinyin:
            rows = cur.execute(select_sql, where_params).fetchall()
            has_keywords = "extension_keywords" in column_names
            filtered_rows = [
                row
                for row in rows
                if _extension_row_keyword_hit(dict(row), keyword_text, has_keywords)
            ]
            total = len(filtered_rows)
            page_rows = filtered_rows[offset : offset + page_size]
        else:
            total_sql = f"select count(1) as total from extension_search_exports{where_sql}"
            total_row = cur.execute(total_sql, where_params).fetchone()
            total = int(total_row["total"] if total_row else 0)
            query_params = list(where_params)
            query_params.extend([page_size, offset])
            page_rows = cur.execute(select_sql + " limit ? offset ?", query_params).fetchall()

        repo_overrides: Dict[str, Dict[str, str]] = {}
        if type_text == "bespokePlugin":
            try:
                from services.extensionService.bespokePluginService import (
                    local_repo_page_overrides,
                )

                repo_overrides = local_repo_page_overrides()
            except Exception as exc:
                print(f"[query_extensions:{type_text}] 读取本地仓库地址失败: {exc}")

        items = []
        for row in page_rows:
            item = dict(row)
            engines = str(item.get("engines") or "").strip()
            version_text = str(item.get("version") or "").strip()
            download_url = str(item.get("download_url") or "").strip()
            fallback_url = str(item.get("fallback_download_url") or "").strip()
            package_file = str(item.get("package_file") or "").strip()
            composed_url, composed_fallback, composed_package = urls_for_build_code(
                str(item.get("code") or ""),
                version_text,
                str(item.get("release_tag") or ""),
                str(item.get("github_repo") or ""),
                str(item.get("gitee_repo") or ""),
            )
            if composed_url:
                download_url = composed_url
                fallback_url = composed_fallback
                package_file = composed_package
            extension_id = str(item.get("extension_id") or "").strip()
            github_page = safe_repo_page_url(item.get("github_url"), GITHUB_HOST)
            gitee_page = safe_repo_page_url(item.get("gitee_url"), GITEE_HOST)
            override = repo_overrides.get(extension_id)
            if override is not None:
                if "githubUrl" in override:
                    github_page = override["githubUrl"]
                if "giteeUrl" in override:
                    gitee_page = override["giteeUrl"]
            items.append(
                {
                    id_key: str(item.get("extension_id") or "").strip(),
                    name_key: str(item.get("extension_name") or "").strip(),
                    slug_key: str(item.get("extension_id") or "").strip(),
                    description_key: str(item.get("extension_description") or "").strip(),
                    icon_key: str(item.get("extension_icon_url") or "").strip(),
                    category_key: str(item.get("extension_category_id") or "").strip(),
                    status_key: str(item.get("extension_status") or "").strip(),
                    version_key: version_text,
                    "versionId": str(item.get("version_id") or "").strip(),
                    "version": version_text,
                    "versionStatus": str(item.get("version_status") or "").strip(),
                    "releaseNotes": str(item.get("release_notes") or "").strip(),
                    "code": str(item.get("code") or "").strip(),
                    "downloadUrl": download_url,
                    "packageFile": package_file,
                    "fallbackDownloadUrl": fallback_url,
                    "installable": satisfies(app_version, engines) if engines else True,
                    "catalogSource": str(item.get("catalog_source") or "").strip(),
                    "githubUrl": github_page,
                    "giteeUrl": gitee_page,
                    "items": _parse_items_json(item.get("items_json")),
                    "tags": _parse_catalog_tags(item.get("tags_json")),
                    "securityLevel": _normalize_security(item.get("security_level")),
                    created_at_key: _safe_int(item.get("extension_created_at"), 0),
                    updated_at_key: _safe_int(item.get("extension_updated_at"), 0),
                    "versionPublishedAt": _safe_int(item.get("version_published_at"), 0),
                }
            )

        status_filter = ""
        status_params: List[Any] = [type_text]
        if "extension_status" in column_names and not status_text:
            status_filter = " and coalesce(extension_status, 'published') != 'yanked'"
        categories_rows = cur.execute(
            "select distinct extension_category_id from extension_search_exports "
            "where extension_type = ? and trim(coalesce(extension_category_id, '')) != '' "
            f"{status_filter} "
            "order by extension_category_id asc",
            status_params,
        ).fetchall()
        statuses_rows = cur.execute(
            "select distinct extension_status from extension_search_exports "
            "where extension_type = ? and trim(coalesce(extension_status, '')) != '' "
            f"{status_filter} "
            "order by extension_status asc",
            status_params,
        ).fetchall()
        categories = [str(r[0] or "").strip() for r in categories_rows if str(r[0] or "").strip()]
        statuses = [str(r[0] or "").strip() for r in statuses_rows if str(r[0] or "").strip()]

        return Resp.ok(
            {
                "items": items,
                "total": total,
                "page": page_no,
                "pageSize": page_size,
                "hasMore": offset + len(items) < total,
                "categories": categories,
                "statuses": statuses,
            }
        )
    except Exception as e:
        print(f"[query_extensions:{type_text}] 查询失败: {e}")
        return Resp.fail(i18n_t("errors.failed_to_query", detail=type_text))
    finally:
        try:
            if conn:
                conn.close()
        except Exception:
            pass


@searchApp.get("/querySkills")
def query_skills(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="skill",
        item_prefix="skill",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryApps")
def query_apps(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="app",
        item_prefix="app",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryFuncs")
def query_funcs(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="func",
        item_prefix="func",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryWorkFlows")
def query_workflows(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="workFlow",
        item_prefix="workFlow",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryBespokePlugins")
def query_bespoke_plugins(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="bespokePlugin",
        item_prefix="bespokePlugin",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryMcpTools")
def query_mcp_tools(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="mcpTool",
        item_prefix="mcpTool",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryMcpServers")
def query_mcp_servers(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="mcpServer",
        item_prefix="mcpServer",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryCollections")
def query_collections(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="collection",
        item_prefix="collection",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )


@searchApp.get("/queryThemes")
def query_themes(
    keyword: str = "",
    category: str = "",
    status: str = "",
    page: int = 1,
    pageSize: int = 30,
):
    return _query_extensions_by_type(
        extension_type="theme",
        item_prefix="theme",
        keyword=keyword,
        category=category,
        status=status,
        page=page,
        pageSize=pageSize,
    )

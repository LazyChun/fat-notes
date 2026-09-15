import json
import os
import sqlite3
import shutil
import tempfile
import threading
import time
import zipfile
from typing import Any, Dict, List, Optional

import requests
from fastapi import APIRouter

from d_types import Resp
from services import configService
from services.searchService.globalSearchService import globalSearchApp
from services.searchService.contentSearchService import contentSearchApp

searchApp = APIRouter()
searchApp.include_router(globalSearchApp)
searchApp.include_router(contentSearchApp)



_FETCH_INTERVAL_SECONDS = 60
_last_fetch_ts = 0.0
_fetch_lock = threading.Lock()


def _queries_index_path() -> str:
    return os.path.normpath(os.path.join(configService.get_queries_path(), "index.json"))


def _read_local_index() -> List[Dict[str, Any]]:
    index_path = _queries_index_path()
    if not os.path.exists(index_path):
        return []
    try:
        with open(index_path, "r", encoding="utf-8") as rf:
            data = json.load(rf)
        if isinstance(data, list):
            return [x for x in data if isinstance(x, dict)]
    except Exception as e:
        print(f"[get_fathub_queries] 读取index.json失败: {e}")
    return []


def _write_local_index(items: List[Dict[str, Any]]) -> None:
    index_path = _queries_index_path()
    normalized_items: List[Dict[str, str]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        build_id = str(item.get("id") or "").strip()
        upload_url = str(item.get("upload_url") or "").strip()
        if build_id and upload_url:
            # index.json 中只保留服务端必需字段，不再落盘 build_module
            normalized_items.append({"id": build_id, "upload_url": upload_url})
    os.makedirs(os.path.dirname(index_path), exist_ok=True)
    with open(index_path, "w", encoding="utf-8") as wf:
        json.dump(normalized_items, wf, ensure_ascii=False, indent=2)


def _infer_module_name(item: Dict[str, Any]) -> str:
    upload_url = str(item.get("upload_url") or "").strip()
    path = upload_url.split("?", 1)[0]
    parts = [part for part in path.split("/") if part]

    # 通用规则：按 URL 末尾结构提取模块名，兼容 searchsqls/searchQueries 等目录名变化
    # 例如 .../{module}/{id}/query.zip -> module 在倒数第3段
    if len(parts) >= 3:
        return str(parts[-3] or "").strip().lower()

    # 兼容历史数据，避免旧 index 或旧接口造成完全不可用
    legacy_module = str(item.get("build_module") or "").strip().lower()
    if legacy_module:
        return legacy_module
    return ""


def _extract_current_keys(index_items: List[Dict[str, Any]]) -> Dict[str, str]:
    keys: Dict[str, str] = {}
    for item in index_items:
        module_name = _infer_module_name(item)
        module_id = str(item.get("id") or "").strip()
        if module_name and module_id:
            keys[module_name] = module_id
    return keys


def _build_query_params(local_keys: Dict[str, str]) -> Dict[str, str]:
    params: Dict[str, str] = {}

    for module_name in ("extension",):
        value = local_keys.get(module_name, "")
        if value:
            params[module_name] = value
    if not params.get("extension"):
        params["extension"] = "empty"
    return params


def _find_extracted_sqlite(extract_dir: str, build_module: str) -> Optional[str]:
    sqlite_files: List[str] = []
    expected_name = f"{build_module}.sqlite"

    for root, _, files in os.walk(extract_dir):
        for file_name in files:
            if file_name.lower().endswith(".sqlite"):
                full_path = os.path.normpath(os.path.join(root, file_name))
                if file_name == expected_name:
                    return full_path
                sqlite_files.append(full_path)

    if len(sqlite_files) == 1:
        return sqlite_files[0]
    return None


def _download_and_extract_updates(items: List[Dict[str, Any]], queries_dir: str) -> bool:
    with tempfile.TemporaryDirectory() as tmp_dir:
        for item in items:
            upload_url = str(item.get("upload_url") or "").strip()
            build_module = _infer_module_name(item)
            build_id = str(item.get("id") or "").strip()

            if not upload_url or not build_module or not build_id:
                print(f"[get_fathub_queries] 返回项字段不完整: {item}")
                return False

            zip_path = os.path.normpath(os.path.join(tmp_dir, f"{build_module}-{build_id}.zip"))
            try:
                resp = requests.get(upload_url, timeout=30)
                resp.raise_for_status()
                with open(zip_path, "wb") as wf:
                    wf.write(resp.content)
            except Exception as e:
                print(f"[get_fathub_queries] 下载失败: module={build_module}, url={upload_url}, err={e}")
                return False

            try:
                with zipfile.ZipFile(zip_path, "r") as zip_ref:
                    module_extract_dir = os.path.normpath(
                        os.path.join(tmp_dir, f"{build_module}-{build_id}")
                    )
                    os.makedirs(module_extract_dir, exist_ok=True)
                    zip_ref.extractall(module_extract_dir)
            except Exception as e:
                print(f"[get_fathub_queries] 解压失败: module={build_module}, zip={zip_path}, err={e}")
                return False

            sqlite_source = _find_extracted_sqlite(module_extract_dir, build_module)
            if not sqlite_source:
                print(
                    f"[get_fathub_queries] 未找到唯一sqlite文件: module={build_module}, extract_dir={module_extract_dir}"
                )
                return False

            target_sqlite = os.path.normpath(os.path.join(queries_dir, f"{build_module}.sqlite"))
            try:
                target_tmp_sqlite = os.path.normpath(
                    os.path.join(queries_dir, f"{build_module}.sqlite.tmp")
                )
                shutil.copyfile(sqlite_source, target_tmp_sqlite)
                os.replace(target_tmp_sqlite, target_sqlite)
            except Exception as e:
                print(
                    f"[get_fathub_queries] 写入sqlite失败: module={build_module}, target={target_sqlite}, err={e}"
                )
                return False
    return True


def _merge_index_by_module(
    old_items: List[Dict[str, Any]], updates: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    merged = list(old_items)
    for update_item in updates:
        module_name = _infer_module_name(update_item)
        if not module_name:
            continue
        replaced = False
        for idx, old_item in enumerate(merged):
            if _infer_module_name(old_item) == module_name:
                merged[idx] = update_item
                replaced = True
                break
        if not replaced:
            merged.append(update_item)
    return merged


def get_fathub_queries():
    global _last_fetch_ts
    now = time.time()
    with _fetch_lock:
        if now - _last_fetch_ts < _FETCH_INTERVAL_SECONDS:
            return True
        _last_fetch_ts = now

    try:
        queries_dir = configService.get_queries_path()
        os.makedirs(queries_dir, exist_ok=True)

        old_index_items = _read_local_index()
        params = _build_query_params(_extract_current_keys(old_index_items))

        base_url = (configService.get_server_url() or "").rstrip("/")
        url = f"{base_url}/api/v1/getQuery"

        response = requests.get(url, params=params, timeout=15)
        response.raise_for_status()
        print(f"[get_fathub_queries] 请求URL: {url}")
        print(f"[get_fathub_queries] 请求参数: {params}")
        print(f"[get_fathub_queries] 响应内容: {response.text}")
        
        response_data = response.json()
        if not isinstance(response_data, dict) or not response_data.get("success"):
            print(f"[get_fathub_queries] 接口返回异常: {response_data}")
            return False

        updates_raw = response_data.get("data") or []
        if not isinstance(updates_raw, list):
            print(f"[get_fathub_queries] 接口data字段不是数组: {response_data}")
            return False

        updates = []
        for item in updates_raw:
            if not isinstance(item, dict):
                continue
            build_id = str(item.get("id") or "").strip()
            upload_url = str(item.get("upload_url") or "").strip()
            if build_id and upload_url:
                updates.append(
                    {
                        "id": build_id,
                        "upload_url": upload_url,
                    }
                )

        if not updates:
            # 无更新时确保index文件存在
            if not os.path.exists(_queries_index_path()):
                _write_local_index(old_index_items)
            return True

        # 先下载并覆盖解压，全部成功后再更新index
        if not _download_and_extract_updates(updates, queries_dir):
            return False

        merged_index = _merge_index_by_module(old_index_items, updates)
        _write_local_index(merged_index)
        return True
    except Exception as e:
        print(f"[get_fathub_queries] 执行失败: {e}")
        return False

def refresh_queries():
    return get_fathub_queries()


@searchApp.post("/refreshQueries")
def refresh_queries_api():
    ok = refresh_queries()
    if ok:
        return Resp.ok({"refreshed": True})
    return Resp.fail("刷新queries失败")


def _safe_int(value: Any, default_value: int) -> int:
    try:
        return int(value)
    except Exception:
        return default_value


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
        return Resp.fail("extension_type不能为空")

    where_clauses: List[str] = ["extension_type = ?"]
    where_params: List[Any] = [type_text]

    if keyword_text:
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

    where_sql = " where " + " and ".join(where_clauses)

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

        total_sql = f"select count(1) as total from extension_search_exports{where_sql}"
        total_row = cur.execute(total_sql, where_params).fetchone()
        total = int(total_row["total"] if total_row else 0)

        table_info_rows = cur.execute("pragma table_info(extension_search_exports)").fetchall()
        column_names = set()
        for row in table_info_rows:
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


        query_sql = (
            "select "
            "extension_id, extension_name, extension_description, extension_icon_url, "
            "extension_category_id, extension_status, extension_created_at, extension_updated_at, "
            "version_id, version, version_status, release_notes, "
            "download_url,"
            "version_published_at "
            "from extension_search_exports"
            f"{where_sql} "
            "order by extension_updated_at desc, extension_created_at desc, extension_name asc "
            "limit ? offset ?"
        )
        query_params = list(where_params)
        query_params.extend([page_size, offset])
        rows = cur.execute(query_sql, query_params).fetchall()

        items = []
        for row in rows:
            item = dict(row)
            items.append(
                {
                    id_key: str(item.get("extension_id") or "").strip(),
                    name_key: str(item.get("extension_name") or "").strip(),
                    slug_key: str(item.get("extension_id") or "").strip(),
                    description_key: str(item.get("extension_description") or "").strip(),
                    icon_key: str(item.get("extension_icon_url") or "").strip(),
                    category_key: str(item.get("extension_category_id") or "").strip(),
                    status_key: str(item.get("extension_status") or "").strip(),
                    version_key: str(item.get("version") or "").strip(),
                    "versionId": str(item.get("version_id") or "").strip(),
                    "version": str(item.get("version") or "").strip(),
                    "versionStatus": str(item.get("version_status") or "").strip(),
                    "releaseNotes": str(item.get("release_notes") or "").strip(),
                    "downloadUrl": str(item.get("download_url") or "").strip(),
                    created_at_key: _safe_int(item.get("extension_created_at"), 0),
                    updated_at_key: _safe_int(item.get("extension_updated_at"), 0),
                    "versionPublishedAt": _safe_int(item.get("version_published_at"), 0),
                }
            )

        categories_rows = cur.execute(
            "select distinct extension_category_id from extension_search_exports "
            "where extension_type = ? and trim(coalesce(extension_category_id, '')) != '' "
            "order by extension_category_id asc",
            (type_text,),
        ).fetchall()
        statuses_rows = cur.execute(
            "select distinct extension_status from extension_search_exports "
            "where extension_type = ? and trim(coalesce(extension_status, '')) != '' "
            "order by extension_status asc",
            (type_text,),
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
        return Resp.fail(f"查询{type_text}失败")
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

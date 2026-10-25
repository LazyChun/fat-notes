import json
import math
import os
import re
import sqlite3
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter
from pydantic import BaseModel, Field

from d_types import Resp
from locales import t as i18n_t
from services import configService
from services.searchService.extensionFeatureMatch import keyword_hit, safe_regex_match
from services.searchService.pinyinMatch import (
    looks_like_latin_query,
    normalize_query_key,
    pinyin_hit,
)

try:
    from pyripgrep import Grep as RipGrepEngine
except Exception:
    RipGrepEngine = None

# 全局搜索服务
globalSearchApp = APIRouter()


ALLOWED_TYPES = (
    "file",
    "extension",
    "feature",
    "workflow",
    "skill",
    "mcp_tool",
    "mcp_server",
    "bespoke_plugin",
    "collection",
    "plugin",
)

EXTENSION_TYPE_MAP: Dict[str, str] = {
    "extension": "app",
    "feature": "func",
    "workflow": "workFlow",
    "skill": "skill",
    "mcp_tool": "mcpTool",
    "mcp_server": "mcpServer",
    "bespoke_plugin": "bespokePlugin",
    "collection": "collection",
}

TYPE_WEIGHT_MAP: Dict[str, float] = {
    "extension": 0.90,
    "bespoke_plugin": 0.89,
    "feature": 0.88,
    "workflow": 0.86,
    "skill": 0.84,
    "mcp_tool": 0.82,
    "mcp_server": 0.80,
    "collection": 0.78,
    "file": 0.72,
}

DEFAULT_TYPES = list(ALLOWED_TYPES)
MAX_QUERY_LENGTH = 200
MAX_QUERY_LIMIT = 100
FILE_SEARCH_SCAN_LIMIT = 200000
FILE_CONTENT_HIT_FACTOR = 8
FILE_CONTENT_GLOB = "*.{json,md,txt,yaml,yml,py,ts,tsx,js,jsx}"


class GlobalSearchQueryInput(BaseModel):
    query: str = ""
    limit: int = 50
    types: List[str] = Field(default_factory=lambda: list(DEFAULT_TYPES))
    withRecentBoost: bool = True


class GlobalSearchRecordInput(BaseModel):
    search_text: str = ""
    selected_type: str
    selected_id: str
    selected_name: str
    selected_payload: Optional[Dict[str, Any]] = None


def _normalize_text(value: Any) -> str:
    return str(value or "").strip()


def _normalize_search_types(raw_types: Optional[List[str]]) -> List[str]:
    if not isinstance(raw_types, list) or len(raw_types) == 0:
        return list(DEFAULT_TYPES)
    result: List[str] = []
    seen = set()
    for item in raw_types:
        item_text = _normalize_text(item).lower()
        if item_text in ALLOWED_TYPES and item_text not in seen:
            seen.add(item_text)
            result.append(item_text)
    if not result:
        return list(DEFAULT_TYPES)
    return result


def _get_search_root_dir() -> str:
    install_root = os.path.dirname(configService.get_extensions_path())
    path = os.path.normpath(os.path.join(install_root, "fatSearch"))
    os.makedirs(path, exist_ok=True)
    return path


def _get_search_db_path() -> str:
    return os.path.normpath(os.path.join(_get_search_root_dir(), "search.sqlite"))


def _ensure_search_db() -> None:
    db_path = _get_search_db_path()
    conn: Optional[sqlite3.Connection] = None
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS search_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                search_text TEXT NOT NULL,
                selected_type TEXT NOT NULL,
                selected_id TEXT NOT NULL,
                selected_name TEXT NOT NULL,
                selected_payload TEXT,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cursor.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_search_history_created_at
            ON search_history(created_at DESC)
            """
        )
        cursor.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_search_history_text
            ON search_history(search_text)
            """
        )
        conn.commit()
    finally:
        if conn:
            conn.close()


def _find_all_ranges(text: str, keyword: str) -> List[List[int]]:
    if not text or not keyword:
        return []
    text_lower = text.lower()
    key_lower = keyword.lower()
    ranges: List[List[int]] = []
    start = 0
    while True:
        idx = text_lower.find(key_lower, start)
        if idx < 0:
            break
        ranges.append([idx, idx + len(keyword)])
        start = idx + len(keyword)
    return ranges


def _split_query_tokens(query: str) -> List[str]:
    return [part for part in re.split(r"\s+", query.strip()) if part]


def _match_text(name: str, desc: str, query: str) -> Optional[Dict[str, Any]]:
    query_text = _normalize_text(query)
    if not query_text:
        return None

    name_text = _normalize_text(name)
    desc_text = _normalize_text(desc)
    query_lower = normalize_query_key(query_text)

    # 名称前缀 > 名称包含 > 描述包含（含拼音/首字母）
    name_hit = pinyin_hit(name_text, query_lower)
    if name_hit == "prefix":
        return {
            "field": "name",
            "ranges": _find_all_ranges(name_text, query_text),
            "score": 1.0,
        }
    if name_hit == "contains":
        return {
            "field": "name",
            "ranges": _find_all_ranges(name_text, query_text),
            "score": 0.9,
        }
    if pinyin_hit(desc_text, query_lower):
        return {
            "field": "desc",
            "ranges": _find_all_ranges(desc_text, query_text),
            "score": 0.72,
        }

    # 空格拆词匹配
    tokens = _split_query_tokens(query_text)
    if len(tokens) > 1:
        if all(pinyin_hit(name_text, token) for token in tokens):
            return {"field": "name", "ranges": [], "score": 0.82}
        if all(pinyin_hit(desc_text, token) for token in tokens):
            return {"field": "desc", "ranges": [], "score": 0.62}
    return None


def _safe_regex_match(pattern: str, query: str) -> bool:
    return safe_regex_match(pattern, query)


def _build_action(search_type: str, item_id: str, ext_type: str = "") -> Dict[str, Any]:
    if search_type == "file":
        return {"kind": "open_file", "payload": {"filePath": item_id}}
    if search_type == "workflow":
        return {"kind": "run_workflow", "payload": {"workflowId": item_id}}
    if search_type == "mcp_tool":
        return {"kind": "open_tool", "payload": {"toolId": item_id}}
    if search_type == "mcp_server":
        return {"kind": "open_server", "payload": {"serverId": item_id}}
    return {
        "kind": "open_extension",
        "payload": {"extensionId": item_id, "extensionType": ext_type or ""},
    }


def _to_search_item(
    item_id: str,
    search_type: str,
    name: str,
    desc: str,
    icon: str,
    match: Dict[str, Any],
    action: Dict[str, Any],
    meta: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    return {
        "id": item_id,
        "type": search_type,
        "name": name,
        "desc": desc,
        "icon": icon,
        "action": action,
        "match": {
            "field": str(match.get("field") or "name"),
            "ranges": match.get("ranges") or [],
            "score": float(match.get("score") or 0),
        },
        "meta": meta or {},
    }


def _get_extension_sqlite_path() -> str:
    return os.path.normpath(os.path.join(configService.get_queries_path(), "extension.sqlite"))


def _load_history_stats() -> Dict[str, Dict[str, float]]:
    _ensure_search_db()
    db_path = _get_search_db_path()
    conn: Optional[sqlite3.Connection] = None
    stats: Dict[str, Dict[str, float]] = {}
    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        rows = cursor.execute(
            """
            SELECT
                selected_type,
                selected_id,
                COUNT(1) AS usage_count,
                MAX(created_at) AS latest_clicked_at
            FROM search_history
            GROUP BY selected_type, selected_id
            """
        ).fetchall()
        for row in rows:
            selected_type = _normalize_text(row["selected_type"])
            selected_id = _normalize_text(row["selected_id"])
            if not selected_type or not selected_id:
                continue
            usage_count = float(row["usage_count"] or 0)
            latest_clicked_at = _normalize_text(row["latest_clicked_at"])
            latest_ts = 0.0
            if latest_clicked_at:
                try:
                    dt = datetime.strptime(latest_clicked_at, "%Y-%m-%d %H:%M:%S")
                    latest_ts = dt.replace(tzinfo=timezone.utc).timestamp()
                except Exception:
                    latest_ts = 0.0
            stats[f"{selected_type}:{selected_id}"] = {
                "usage_count": usage_count,
                "latest_ts": latest_ts,
            }
    except Exception as e:
        print(f"[global_search] 读取历史统计失败: {e}")
    finally:
        if conn:
            conn.close()
    return stats


def _recency_score(latest_ts: float, now_ts: float) -> float:
    if latest_ts <= 0:
        return 0.0
    hours = max((now_ts - latest_ts) / 3600.0, 0.0)
    return math.exp(-hours / 72.0)


def _usage_score(usage_count: float) -> float:
    if usage_count <= 0:
        return 0.0
    return min(1.0, usage_count / 20.0)


def _apply_rank_score(
    items: List[Dict[str, Any]], with_recent_boost: bool
) -> List[Dict[str, Any]]:
    history_stats = _load_history_stats() if with_recent_boost else {}
    now_ts = time.time()
    for item in items:
        item_type = _normalize_text(item.get("type"))
        item_id = _normalize_text(item.get("id"))
        match_info = item.get("match") or {}
        text_score = float(match_info.get("score") or 0)
        type_weight = TYPE_WEIGHT_MAP.get(item_type, 0.5)
        recency = 0.0
        usage = 0.0
        latest_ts = 0.0
        if with_recent_boost:
            stat = history_stats.get(f"{item_type}:{item_id}") or {}
            latest_ts = float(stat.get("latest_ts") or 0)
            usage_count = float(stat.get("usage_count") or 0)
            recency = _recency_score(latest_ts, now_ts)
            usage = _usage_score(usage_count)
        total = 0.55 * text_score + 0.20 * type_weight + 0.15 * recency + 0.10 * usage
        item["_rankScore"] = total
        item["_latestTs"] = latest_ts
    return items


def _dedupe_items(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    best_map: Dict[str, Dict[str, Any]] = {}
    for item in items:
        key = f"{_normalize_text(item.get('type'))}:{_normalize_text(item.get('id'))}"
        old = best_map.get(key)
        if old is None:
            best_map[key] = item
            continue
        if float(item.get("_rankScore") or 0) > float(old.get("_rankScore") or 0):
            best_map[key] = item
    return list(best_map.values())


def _sort_items(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    def sort_key(item: Dict[str, Any]) -> Tuple[float, float, int, str]:
        return (
            -float(item.get("_rankScore") or 0),
            -float(item.get("_latestTs") or 0),
            len(_normalize_text(item.get("name"))),
            _normalize_text(item.get("name")).lower(),
        )

    return sorted(items, key=sort_key)


def _search_extensions(query: str, search_types: List[str], limit: int) -> List[Dict[str, Any]]:
    if not query:
        return []

    sqlite_path = _get_extension_sqlite_path()
    if not os.path.exists(sqlite_path):
        return []

    ext_types = [EXTENSION_TYPE_MAP[t] for t in search_types if t in EXTENSION_TYPE_MAP]
    if not ext_types:
        return []

    conn: Optional[sqlite3.Connection] = None
    results: List[Dict[str, Any]] = []
    try:
        conn = sqlite3.connect(sqlite_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        table_info_rows = cursor.execute(
            "PRAGMA table_info(extension_search_exports)"
        ).fetchall()
        columns = {str(r["name"] or "").strip() for r in table_info_rows}
        has_feature_match = "feature_match" in columns
        has_keywords = "extension_keywords" in columns
        has_status = "extension_status" in columns
        has_json = False
        if has_keywords:
            try:
                cursor.execute("SELECT json_valid('[]')").fetchone()
                has_json = True
            except Exception:
                has_json = False
        # Latin/pinyin queries cannot rely on SQL LIKE of Chinese names — load a
        # broader candidate set and filter with pinyin_hit / keyword_hit in Python.
        latin_query = looks_like_latin_query(query)
        for ext_type in ext_types:
            query_params: List[Any] = [ext_type]
            if latin_query:
                where_sql = "extension_type = ?"
            else:
                where_sql = (
                    "extension_type = ? AND ("
                    "extension_name LIKE ? OR extension_description LIKE ? OR "
                    "extension_short_desc LIKE ? OR extension_id LIKE ?"
                )
                like_text = f"%{query}%"
                query_params.extend([like_text, like_text, like_text, like_text])
                if has_feature_match:
                    where_sql += " OR trim(coalesce(feature_match, '')) != ''"
                if has_keywords and has_json:
                    where_sql += (
                        " OR (json_valid(extension_keywords) AND EXISTS ("
                        "SELECT 1 FROM json_each(extension_keywords) je "
                        "WHERE CAST(je.value AS TEXT) LIKE ?))"
                    )
                    query_params.append(like_text)
                where_sql += ")"
            if has_status:
                where_sql += " AND coalesce(extension_status, 'published') != 'yanked'"
            select_cols = [
                "extension_id",
                "extension_name",
                "extension_description",
                "extension_short_desc",
                "extension_icon_url",
                "extension_type",
            ]
            if has_feature_match:
                select_cols.append("feature_match")
            if has_keywords:
                select_cols.append("extension_keywords")
            sql = (
                f"SELECT {', '.join(select_cols)} "
                "FROM extension_search_exports "
                f"WHERE {where_sql} "
                "ORDER BY extension_updated_at DESC, extension_created_at DESC "
                "LIMIT ?"
            )
            query_params.append(min(max(limit * 2, 40), 2000 if latin_query else 300))
            rows = cursor.execute(sql, query_params).fetchall()
            for row in rows:
                extension_id = _normalize_text(row["extension_id"])
                extension_name = _normalize_text(row["extension_name"])
                extension_desc = _normalize_text(row["extension_description"]) or _normalize_text(
                    row["extension_short_desc"]
                )
                if not extension_id or not extension_name:
                    continue
                search_type = next(
                    (k for k, v in EXTENSION_TYPE_MAP.items() if v == _normalize_text(row["extension_type"])),
                    "extension",
                )
                text_match = _match_text(extension_name, extension_desc, query)
                feature_match_info: Optional[Dict[str, Any]] = None
                if has_feature_match:
                    feature_pattern = _normalize_text(row["feature_match"])
                    if feature_pattern and _safe_regex_match(feature_pattern, query):
                        feature_match_info = {"field": "feature_match", "ranges": [], "score": 0.78}
                keyword_match_info: Optional[Dict[str, Any]] = None
                if has_keywords and keyword_hit(row["extension_keywords"], query):
                    keyword_match_info = {"field": "keyword", "ranges": [], "score": 0.72}
                best_match = text_match
                for candidate in (feature_match_info, keyword_match_info):
                    if candidate and (
                        best_match is None
                        or float(candidate["score"]) > float(best_match.get("score") or 0)
                    ):
                        best_match = candidate
                if best_match is None:
                    continue
                action = _build_action(search_type, extension_id, ext_type=_normalize_text(row["extension_type"]))
                results.append(
                    _to_search_item(
                        item_id=extension_id,
                        search_type=search_type,
                        name=extension_name,
                        desc=extension_desc,
                        icon=_normalize_text(row["extension_icon_url"]),
                        match=best_match,
                        action=action,
                        meta={"extensionType": _normalize_text(row["extension_type"])},
                    )
                )
    except Exception as e:
        print(f"[global_search] extension 检索失败: {e}")
    finally:
        if conn:
            conn.close()
    return results


def _safe_walk_file_candidates(
    root_path: str, query: str, max_matches: int
) -> List[Tuple[str, str]]:
    if not root_path or not os.path.isdir(root_path):
        return []
    q = query.lower()
    candidates: List[Tuple[str, str]] = []
    scanned = 0
    safe_max_matches = max(int(max_matches or 0), 1)
    for current_root, dirs, files in os.walk(root_path):
        dirs[:] = [
            d
            for d in dirs
            if d
            not in {
                ".git",
                ".svn",
                ".idea",
                "node_modules",
                "__pycache__",
                "dist",
                ".venv",
            }
        ]
        for file_name in files:
            scanned += 1
            if scanned > FILE_SEARCH_SCAN_LIMIT:
                return candidates
            if q in file_name.lower():
                abs_path = os.path.normpath(os.path.join(current_root, file_name))
                rel_path = os.path.relpath(abs_path, root_path).replace("\\", "/")
                candidates.append((abs_path, rel_path))
                if len(candidates) >= safe_max_matches:
                    return candidates
    return candidates


def _parse_ripgrep_content_line(raw_line: str) -> Optional[Tuple[str, int, str]]:
    text = _normalize_text(raw_line)
    if not text:
        return None
    parts = text.rsplit(":", 2)
    if len(parts) != 3:
        return None
    file_path = os.path.normpath(parts[0])
    try:
        line_no = int(parts[1])
    except Exception:
        return None
    line_text = parts[2]
    return (file_path, line_no, line_text)


def _search_file_content_by_ripgrep(root_path: str, query: str, limit: int) -> List[Dict[str, Any]]:
    if RipGrepEngine is None:
        return []
    if not root_path or not os.path.isdir(root_path):
        return []
    query_text = _normalize_text(query)
    if not query_text:
        return []

    results: List[Dict[str, Any]] = []
    seen = set()
    head_limit = min(max(limit * FILE_CONTENT_HIT_FACTOR, 40), 500)
    pattern = re.escape(query_text)
    try:
        grep = RipGrepEngine()
        lines = grep.search(
            pattern=pattern,
            path=root_path,
            glob=FILE_CONTENT_GLOB,
            output_mode="content",
            n=True,
            i=True,
            head_limit=head_limit,
        )
        for line in lines or []:
            parsed = _parse_ripgrep_content_line(str(line or ""))
            if not parsed:
                continue
            abs_path, line_no, line_text = parsed
            if not os.path.isfile(abs_path):
                continue
            dedupe_key = os.path.normcase(abs_path)
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)

            rel_path = os.path.relpath(abs_path, root_path).replace("\\", "/")
            file_name = os.path.basename(abs_path)
            name_match = _match_text(file_name, rel_path, query_text)
            if name_match:
                match = name_match
            else:
                match = {
                    "field": "desc",
                    "ranges": _find_all_ranges(line_text, query_text),
                    "score": 0.80,
                }
            desc = f"{rel_path}:{line_no}  {line_text.strip()}"
            results.append(
                _to_search_item(
                    item_id=abs_path,
                    search_type="file",
                    name=file_name,
                    desc=desc,
                    icon="",
                    match=match,
                    action=_build_action("file", abs_path),
                    meta={"lineNo": line_no, "lineText": line_text.strip()},
                )
            )
            if len(results) >= head_limit:
                break
    except Exception as e:
        print(f"[global_search] ripgrep content 检索失败: {e}")
    return results


def _load_current_book_page_infos() -> List[Dict[str, Any]]:
    book_path = _normalize_text(configService.get_current_opening_book())
    if not book_path:
        return []
    files_info_path = os.path.normpath(os.path.join(book_path, "files.json"))
    if not os.path.isfile(files_info_path):
        return []
    try:
        with open(files_info_path, "r", encoding="utf-8") as fp:
            data = json.load(fp)
            if isinstance(data, list):
                return [item for item in data if isinstance(item, dict)]
    except Exception as e:
        print(f"[global_search] 读取 files.json 失败: {e}")
    return []


def _build_file_rel_path(file_id: str, file_name: str, parent_id: str, id_to_info: Dict[str, Dict[str, Any]]) -> str:
    names = [_normalize_text(file_name)]
    current_parent_id = _normalize_text(parent_id)
    visited = {file_id}
    while current_parent_id and current_parent_id not in visited:
        visited.add(current_parent_id)
        parent_info = id_to_info.get(current_parent_id) or {}
        parent_name = _normalize_text(parent_info.get("name"))
        if parent_name:
            names.append(parent_name)
        current_parent_id = _normalize_text(parent_info.get("parentId"))
    names = [name for name in reversed(names) if name]
    return "/".join(names)


def _search_file_names_by_page_infos(query: str, limit: int) -> List[Dict[str, Any]]:
    page_infos = _load_current_book_page_infos()
    if not page_infos:
        return []

    book_path = _normalize_text(configService.get_current_opening_book())
    if not book_path:
        return []

    id_to_info: Dict[str, Dict[str, Any]] = {}
    for info in page_infos:
        item_id = _normalize_text(info.get("id"))
        if item_id:
            id_to_info[item_id] = info

    results: List[Dict[str, Any]] = []
    safe_limit = max(int(limit or 0), 1)
    for info in page_infos:
        file_id = _normalize_text(info.get("id"))
        file_name = _normalize_text(info.get("name"))
        parent_id = _normalize_text(info.get("parentId"))
        if not file_id or not file_name:
            continue
        rel_path = _build_file_rel_path(file_id, file_name, parent_id, id_to_info)
        match = _match_text(file_name, rel_path, query)
        if not match:
            continue

        file_path = os.path.normpath(os.path.join(book_path, "fatFiles", f"{file_id}.json"))
        if not os.path.isfile(file_path):
            continue

        results.append(
            _to_search_item(
                item_id=file_path,
                search_type="file",
                name=file_name,
                desc=rel_path,
                icon="",
                match=match,
                action=_build_action("file", file_path),
                meta={"fileId": file_id, "parentId": parent_id},
            )
        )
        if len(results) >= max(safe_limit * 2, 30):
            break
    return results


_FUNC_MATCH_CACHE: Dict[str, Tuple[int, List[Dict[str, str]]]] = {}


def _layout_boxes(block: Dict[str, Any]) -> List[Dict[str, Any]]:
    options = block.get("options") if isinstance(block.get("options"), dict) else {}
    block_type = _normalize_text(block.get("type"))
    boxes: List[Any] = []
    if block_type == "tabs":
        boxes = (options.get("tabs") or {}).get("boxs") or []
    elif block_type == "scene":
        boxes = (options.get("scene") or {}).get("boxs") or []
    elif block_type == "splitter":
        panels = (options.get("splitter") or {}).get("panels") or []
        boxes = [panel.get("box") for panel in panels if isinstance(panel, dict)]
    elif block_type == "carousel":
        boxes = (options.get("carousel") or {}).get("slides") or []
    elif block_type == "message":
        boxes = [(options.get("message") or {}).get("contentItemsBox")]
    elif block_type == "notification":
        boxes = [(options.get("notification") or {}).get("descriptionItemsBox")]
    else:
        conf = options.get(block_type) or {}
        if isinstance(conf, dict):
            boxes = [conf.get("box")]
    return [box for box in boxes if isinstance(box, dict)]


def _box_child_ids(box: Dict[str, Any]) -> List[str]:
    ids: List[str] = []
    for item in box.get("blocks") or []:
        if isinstance(item, dict) and item.get("id"):
            ids.append(_normalize_text(item.get("id")))
    return [item_id for item_id in ids if item_id]


def _collect_input_blocks(
    blocks_by_id: Dict[str, Dict[str, Any]], root_ids: List[str]
) -> List[Dict[str, Any]]:
    found: List[Dict[str, Any]] = []
    stack = list(root_ids)
    seen = set()
    while stack:
        block_id = stack.pop()
        if not block_id or block_id in seen:
            continue
        seen.add(block_id)
        block = blocks_by_id.get(block_id)
        if not isinstance(block, dict):
            continue
        if _normalize_text(block.get("type")) == "input":
            found.append(block)
        for box in _layout_boxes(block):
            stack.extend(_box_child_ids(box))
    return found


def _display_block_name(raw: Any, fallback: str) -> str:
    text = _normalize_text(raw)
    if not text or text.startswith("block."):
        return fallback
    return text


def _input_block_label(block: Dict[str, Any], index: int) -> str:
    title = _display_block_name(block.get("title"), "")
    if title:
        return title
    options = block.get("options") if isinstance(block.get("options"), dict) else {}
    input_conf = options.get("input") if isinstance(options.get("input"), dict) else {}
    for key in ("formItemLabel", "placeholder", "varName"):
        text = _normalize_text(input_conf.get(key))
        if text:
            return text
    return f"输入框 {index + 1}"


def _parse_board_func_rules(path: str, board_id: str) -> List[Dict[str, str]]:
    with open(path, "r", encoding="utf-8") as fp:
        text = fp.read()
    if "searchMatches" not in text:
        return []
    data = json.loads(text)
    if not isinstance(data, dict):
        return []
    blocks = data.get("blocks")
    if not isinstance(blocks, list):
        return []
    blocks_by_id: Dict[str, Dict[str, Any]] = {}
    for block in blocks:
        if isinstance(block, dict) and block.get("id"):
            blocks_by_id[_normalize_text(block.get("id"))] = block
    rules: List[Dict[str, str]] = []
    for block in blocks:
        if not isinstance(block, dict):
            continue
        if _normalize_text(block.get("type")) != "functionPanel":
            continue
        func_id = _normalize_text(block.get("id"))
        if not func_id:
            continue
        options = block.get("options") if isinstance(block.get("options"), dict) else {}
        panel = options.get("functionPanel") if isinstance(options.get("functionPanel"), dict) else {}
        raw_rules = panel.get("searchMatches")
        if not isinstance(raw_rules, list) or not raw_rules:
            continue
        root_ids: List[str] = []
        for box in _layout_boxes(block):
            root_ids.extend(_box_child_ids(box))
        inputs = _collect_input_blocks(blocks_by_id, root_ids)
        input_labels = {
            _normalize_text(item.get("id")): _input_block_label(item, index)
            for index, item in enumerate(inputs)
            if _normalize_text(item.get("id"))
        }
        func_name = _display_block_name(block.get("title"), "") or _display_block_name(
            block.get("defaultTitle"), ""
        )
        for rule in raw_rules:
            if not isinstance(rule, dict):
                continue
            block_id = _normalize_text(rule.get("blockId"))
            pattern = _normalize_text(rule.get("pattern"))
            if not block_id or not pattern or block_id not in input_labels:
                continue
            rules.append(
                {
                    "boardId": board_id,
                    "funcId": func_id,
                    "funcName": func_name,
                    "blockId": block_id,
                    "inputLabel": input_labels[block_id],
                    "pattern": pattern,
                }
            )
    return rules


def _load_board_func_rules(path: str, board_id: str) -> List[Dict[str, str]]:
    try:
        mtime_ns = os.stat(path).st_mtime_ns
    except OSError:
        return []
    cached = _FUNC_MATCH_CACHE.get(path)
    if cached and cached[0] == mtime_ns:
        return cached[1]
    try:
        rules = _parse_board_func_rules(path, board_id)
    except Exception:
        return []
    _FUNC_MATCH_CACHE[path] = (mtime_ns, rules)
    return rules


def _search_function_inputs(query: str, limit: int) -> List[Dict[str, Any]]:
    """当前笔记本里，功能卡片为输入框配置的搜索正则。"""
    query_text = _normalize_text(query)
    if not query_text:
        return []
    book_path = _normalize_text(configService.get_current_opening_book())
    if not book_path:
        return []
    files_dir = os.path.normpath(os.path.join(book_path, "fatFiles"))
    if not os.path.isdir(files_dir):
        return []

    page_names: Dict[str, str] = {}
    for info in _load_current_book_page_infos():
        file_id = _normalize_text(info.get("id"))
        file_name = _normalize_text(info.get("name"))
        if file_id and file_name:
            page_names[file_id] = file_name

    results: List[Dict[str, Any]] = []
    seen = set()
    safe_limit = max(int(limit or 0), 1)
    try:
        file_names = os.listdir(files_dir)
    except OSError:
        return []
    for file_name in file_names:
        if not file_name.lower().endswith(".json"):
            continue
        board_id = os.path.splitext(file_name)[0]
        if not board_id:
            continue
        file_path = os.path.normpath(os.path.join(files_dir, file_name))
        if not os.path.isfile(file_path):
            continue
        for rule in _load_board_func_rules(file_path, board_id):
            dedupe_key = f"{rule['boardId']}:{rule['funcId']}:{rule['blockId']}"
            if dedupe_key in seen:
                continue
            if not safe_regex_match(rule["pattern"], query_text):
                continue
            seen.add(dedupe_key)
            func_name = rule["funcName"] or page_names.get(board_id) or board_id
            input_label = rule["inputLabel"]
            desc = f"{input_label} · {query_text}" if input_label else query_text
            results.append(
                _to_search_item(
                    item_id=f"func-input:{board_id}:{rule['funcId']}:{rule['blockId']}",
                    search_type="feature",
                    name=func_name,
                    desc=desc,
                    icon="",
                    match={"field": "input", "ranges": [], "score": 0.85},
                    action={
                        "kind": "open_file",
                        "payload": {
                            "filePath": file_path,
                            "fileId": board_id,
                            "boardId": board_id,
                            "funcId": rule["funcId"],
                            "blockId": rule["blockId"],
                            "fillValue": query_text,
                        },
                    },
                    meta={"fileId": board_id, "inputMatch": True},
                )
            )
            if len(results) >= safe_limit:
                return results
    return results


def _search_files(query: str, limit: int) -> List[Dict[str, Any]]:
    book_path = configService.get_current_opening_book()
    results: List[Dict[str, Any]] = []

    # 1) 文件名检索（按 /currentBook/pagInfos 同源数据）
    results.extend(_search_file_names_by_page_infos(query, limit))

    # 2) 文件内容检索（ripgrep-python）
    content_items = _search_file_content_by_ripgrep(book_path, query, limit)
    results.extend(content_items)
    return results


def _safe_parse_payload(raw: str) -> Dict[str, Any]:
    text = _normalize_text(raw)
    if not text:
        return {}
    try:
        data = json.loads(text)
        if isinstance(data, dict):
            return data
        return {}
    except Exception:
        return {}


def _query_recent_items(limit: int) -> List[Dict[str, Any]]:
    _ensure_search_db()
    db_path = _get_search_db_path()
    conn: Optional[sqlite3.Connection] = None
    results: List[Dict[str, Any]] = []
    seen = set()
    safe_limit = max(min(int(limit or 20), 100), 1)
    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        rows = cursor.execute(
            """
            SELECT
                search_text,
                selected_type,
                selected_id,
                selected_name,
                selected_payload,
                created_at
            FROM search_history
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (safe_limit * 5,),
        ).fetchall()
        for row in rows:
            selected_type = _normalize_text(row["selected_type"]).lower()
            selected_id = _normalize_text(row["selected_id"])
            selected_name = _normalize_text(row["selected_name"])
            if not selected_type or not selected_id or not selected_name:
                continue
            dedupe_key = f"{selected_type}:{selected_id}"
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            payload = _safe_parse_payload(_normalize_text(row["selected_payload"]))
            action_kind = "open_extension"
            if selected_type == "file":
                action_kind = "open_file"
            elif selected_type == "workflow":
                action_kind = "run_workflow"
            elif selected_type == "mcp_tool":
                action_kind = "open_tool"
            elif selected_type == "mcp_server":
                action_kind = "open_server"
            elif selected_type == "plugin":
                action_kind = "open_plugin_item"
            if payload.get("blockId") and (
                payload.get("fileId") or payload.get("boardId") or payload.get("filePath")
            ):
                action_kind = "open_file"
            results.append(
                {
                    "id": selected_id,
                    "type": selected_type,
                    "name": selected_name,
                    "desc": _normalize_text(row["search_text"]),
                    "icon": "",
                    "action": {"kind": action_kind, "payload": payload},
                    "match": {"field": "name", "ranges": [], "score": 0},
                    "meta": {"createdAt": _normalize_text(row["created_at"])},
                }
            )
            if len(results) >= safe_limit:
                break
    except Exception as e:
        print(f"[global_search] 查询 recent 失败: {e}")
    finally:
        if conn:
            conn.close()
    return results


@globalSearchApp.post("/query")
def query_global_search(input: GlobalSearchQueryInput):
    start_ts = time.time()
    query = _normalize_text(input.query)
    query = query[:MAX_QUERY_LENGTH]
    if not query:
        return Resp.ok({"items": [], "costMs": int((time.time() - start_ts) * 1000)})

    safe_limit = max(min(int(input.limit or 50), MAX_QUERY_LIMIT), 1)
    search_types = _normalize_search_types(input.types)
    with_recent_boost = bool(input.withRecentBoost)

    merged_items: List[Dict[str, Any]] = []
    if "file" in search_types:
        try:
            merged_items.extend(_search_files(query, safe_limit))
        except Exception as e:
            print(f"[global_search] file 检索异常: {e}")

    extension_related_types = [t for t in search_types if t in EXTENSION_TYPE_MAP]
    if extension_related_types:
        try:
            merged_items.extend(_search_extensions(query, extension_related_types, safe_limit))
        except Exception as e:
            print(f"[global_search] extension 聚合检索异常: {e}")

    if "feature" in search_types:
        try:
            merged_items.extend(_search_function_inputs(query, safe_limit))
        except Exception as e:
            print(f"[global_search] 功能输入匹配检索异常: {e}")

    merged_items = _apply_rank_score(merged_items, with_recent_boost=with_recent_boost)
    merged_items = _dedupe_items(merged_items)
    merged_items = _sort_items(merged_items)
    merged_items = merged_items[:safe_limit]
    for item in merged_items:
        item.pop("_rankScore", None)
        item.pop("_latestTs", None)

    return Resp.ok(
        {
            "items": merged_items,
            "costMs": int((time.time() - start_ts) * 1000),
        }
    )


@globalSearchApp.get("/recent")
def get_global_search_recent(limit: int = 20):
    safe_limit = max(min(int(limit or 20), 100), 1)
    items = _query_recent_items(safe_limit)
    return Resp.ok({"items": items})


@globalSearchApp.post("/record")
def record_global_search(input: GlobalSearchRecordInput):
    selected_type = _normalize_text(input.selected_type).lower()
    selected_id = _normalize_text(input.selected_id)
    selected_name = _normalize_text(input.selected_name)
    search_text = _normalize_text(input.search_text)[:MAX_QUERY_LENGTH]
    if selected_type not in ALLOWED_TYPES:
        return Resp.fail(i18n_t("errors.invalid_selected_type"))
    if not selected_id:
        return Resp.fail(i18n_t("errors.selected_id_cannot_be_empty"))
    if not selected_name:
        return Resp.fail(i18n_t("errors.selected_name_cannot_be_empty"))

    _ensure_search_db()
    db_path = _get_search_db_path()
    conn: Optional[sqlite3.Connection] = None
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO search_history
            (search_text, selected_type, selected_id, selected_name, selected_payload)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                search_text,
                selected_type,
                selected_id,
                selected_name,
                json.dumps(input.selected_payload or {}, ensure_ascii=False),
            ),
        )
        conn.commit()
        return Resp.ok({"saved": True})
    except Exception as e:
        print(f"[global_search] 写入 history 失败: {e}")
        # 历史记录失败不影响主流程
        return Resp.ok({"saved": False})
    finally:
        if conn:
            conn.close()

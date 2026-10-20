import json
import os
import re
import sqlite3
from typing import Any, Dict, List, Optional, Set

from services.searchService.pinyinMatch import normalize_query_key, pinyin_hit


def safe_regex_match(pattern: str, query: str) -> bool:
    if not pattern or not query:
        return False
    try:
        return re.search(pattern, query, re.IGNORECASE, timeout=0.02) is not None
    except TypeError:
        try:
            return re.search(pattern, query, re.IGNORECASE) is not None
        except Exception:
            return False
    except Exception:
        return False


def parse_keywords(raw: Any) -> List[str]:
    values = raw
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            return []
        try:
            values = json.loads(text)
        except Exception:
            return []
    if not isinstance(values, list):
        return []
    keywords: List[str] = []
    for item in values:
        if isinstance(item, str) and item.strip():
            keywords.append(item.strip())
    return keywords


def keyword_hit(raw: Any, query: str) -> bool:
    needle = normalize_query_key(query)
    if not needle:
        return False
    for item in parse_keywords(raw):
        if pinyin_hit(item, needle):
            return True
    return False


def select_features(
    features: Any,
    query: str,
    text_hit: bool,
    feature_pattern: str = "",
) -> Optional[List[Dict[str, str]]]:
    """命中时返回要交给 AI 的能力列表；未命中返回 None。"""
    normalized: List[Dict[str, str]] = []
    regex_hits: List[Dict[str, str]] = []
    if isinstance(features, str):
        try:
            features = json.loads(features)
        except Exception:
            features = []
    if not isinstance(features, list):
        features = []
    for feature in features:
        if not isinstance(feature, dict):
            continue
        item = {
            "id": str(feature.get("id") or "").strip(),
            "name": str(feature.get("name") or "").strip(),
            "description": str(feature.get("description") or "").strip(),
        }
        if not item["id"] and not item["name"]:
            continue
        normalized.append(item)
        pattern = str(feature.get("match") or "")
        if pattern and safe_regex_match(pattern, query):
            regex_hits.append(item)
    if regex_hits:
        return regex_hits
    combined_hit = bool(feature_pattern) and safe_regex_match(feature_pattern, query)
    if combined_hit or text_hit:
        return normalized
    return None


def _table_columns(conn: sqlite3.Connection) -> Set[str]:
    rows = conn.execute("PRAGMA table_info(extension_search_exports)").fetchall()
    columns = set()
    for row in rows:
        try:
            name = row["name"]
        except Exception:
            name = row[1]
        text = str(name or "").strip()
        if text:
            columns.add(text)
    return columns


def match_extension_features(
    sqlite_path: str,
    query: str,
    limit: int,
    installed_ids: Set[str],
    text_match,
) -> List[Dict[str, Any]]:
    query_text = str(query or "").strip()
    if not query_text or not os.path.exists(sqlite_path):
        return []
    safe_limit = max(min(int(limit or 8), 50), 1)
    conn = sqlite3.connect(sqlite_path)
    conn.row_factory = sqlite3.Row
    try:
        columns = _table_columns(conn)
        if "extension_id" not in columns:
            return []
        select_cols = [
            "extension_id",
            "extension_type",
            "extension_name",
            "extension_description",
        ]
        for optional in (
            "extension_short_desc",
            "extension_keywords",
            "feature_match",
            "features_json",
            "version",
            "extension_status",
        ):
            if optional in columns:
                select_cols.append(optional)
        where = ""
        if "extension_status" in columns:
            where = " WHERE coalesce(extension_status, 'published') != 'yanked'"
        sql = f"SELECT {', '.join(select_cols)} FROM extension_search_exports{where}"
        rows = conn.execute(sql).fetchall()
    finally:
        conn.close()

    ranked: List[Dict[str, Any]] = []
    for row in rows:
        data = {key: row[key] for key in row.keys()}
        name = str(data.get("extension_name") or "").strip()
        desc = str(data.get("extension_description") or "").strip() or str(
            data.get("extension_short_desc") or ""
        ).strip()
        if not name:
            continue
        text_info = text_match(name, desc, query_text) if text_match else None
        keywords_hit = "extension_keywords" in data and keyword_hit(data.get("extension_keywords"), query_text)
        text_hit = text_info is not None or keywords_hit
        features = select_features(
            data.get("features_json"),
            query_text,
            text_hit,
            str(data.get("feature_match") or ""),
        )
        if features is None:
            continue
        score = float(text_info.get("score") or 0) if text_info else 0
        feature_pattern = str(data.get("feature_match") or "")
        if feature_pattern and safe_regex_match(feature_pattern, query_text):
            score = max(score, 0.78)
        elif keywords_hit:
            score = max(score, 0.72)
        extension_id = str(data.get("extension_id") or "").strip()
        ranked.append(
            {
                "extensionId": extension_id,
                "extensionType": str(data.get("extension_type") or "").strip(),
                "name": name,
                "description": str(data.get("extension_description") or "").strip(),
                "features": features,
                "version": str(data.get("version") or "").strip(),
                "installed": extension_id in installed_ids,
                "_score": score,
            }
        )
    ranked.sort(key=lambda item: (-float(item.get("_score") or 0), item.get("name") or ""))
    result = []
    for item in ranked[:safe_limit]:
        copied = dict(item)
        copied.pop("_score", None)
        result.append(copied)
    return result

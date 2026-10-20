"""Shared pinyin / initials matching for backend keyword filters."""

from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple

_pinyin_keys_cache: Dict[str, Tuple[str, str]] = {}
_char_pinyin_cache: Dict[str, Tuple[str, str]] = {}


def pinyin_keys(text: str) -> Tuple[str, str]:
    """生成文本的全拼与首字母键（带缓存；支持中英混排）。"""
    cached = _pinyin_keys_cache.get(text)
    if cached is not None:
        return cached
    try:
        from pypinyin import Style, lazy_pinyin

        def _clean(parts: list) -> str:
            return re.sub(r"[^a-z0-9]", "", "".join(parts).lower())

        full = _clean(lazy_pinyin(text, style=Style.NORMAL))
        initials = _clean(lazy_pinyin(text, style=Style.FIRST_LETTER))
        keys = (full, initials)
    except Exception:
        keys = ("", "")
    _pinyin_keys_cache[text] = keys
    return keys


def char_pinyin(ch: str) -> Tuple[str, str]:
    """单字符全拼与首字母（字母数字原样保留；其它符号为空）。"""
    cached = _char_pinyin_cache.get(ch)
    if cached is not None:
        return cached
    if len(ch) != 1:
        keys = ("", "")
    elif ch.isascii() and ch.isalnum():
        lower = ch.lower()
        keys = (lower, lower)
    else:
        try:
            from pypinyin import Style, lazy_pinyin

            full_parts = lazy_pinyin(ch, style=Style.NORMAL)
            init_parts = lazy_pinyin(ch, style=Style.FIRST_LETTER)
            full = re.sub(r"[^a-z0-9]", "", "".join(full_parts).lower())
            initial = re.sub(r"[^a-z0-9]", "", "".join(init_parts).lower())
            keys = (full, initial)
        except Exception:
            keys = ("", "")
    _char_pinyin_cache[ch] = keys
    return keys


def normalize_query_key(query: str) -> str:
    return re.sub(r"\s+", "", str(query or "").strip().lower())


def looks_like_latin_query(query: str) -> bool:
    """True when the query is only letters/digits (typical pinyin / initials input)."""
    q = normalize_query_key(query)
    return bool(q) and re.fullmatch(r"[a-z0-9]+", q) is not None


def pinyin_hit(text: str, query: str) -> Optional[str]:
    """拼音命中层级：prefix / contains；未命中返回 None。"""
    q = normalize_query_key(query)
    if not q:
        return None
    raw = str(text or "")
    lower = raw.lower()
    if lower.startswith(q):
        return "prefix"
    if q in lower:
        return "contains"
    full, initials = pinyin_keys(raw)
    if full.startswith(q) or initials.startswith(q):
        return "prefix"
    if q in full or q in initials:
        return "contains"
    return None


def _try_consume_pinyin(text: str, start: int, query: str) -> Optional[int]:
    """
    从 text[start] 起用全拼/首字母消费 query。
    成功返回结束下标（不含），失败返回 None。
    """
    qi = 0
    pos = start
    n = len(text)
    qn = len(query)
    while qi < qn and pos < n:
        full, initial = char_pinyin(text[pos])
        remaining = query[qi:]
        if full and remaining.startswith(full):
            qi += len(full)
            pos += 1
            continue
        if initial and remaining.startswith(initial):
            qi += len(initial)
            pos += 1
            continue
        # 无拼音贡献的字符：已开始匹配则中断，否则跳过
        if qi == 0:
            return None
        return None
    return pos if qi >= qn else None


def find_pinyin_ranges(
    text: str,
    query: str,
    *,
    whole_word: bool = False,
) -> List[Tuple[int, int]]:
    """
    在文本中查找可由拼音/首字母命中 query 的字符区间 [start, end)。
    仅对拉丁查询生效；用于内容搜索高亮。
    """
    q = normalize_query_key(query)
    if not q or not looks_like_latin_query(q):
        return []
    raw = str(text or "")
    if not raw:
        return []

    ranges: List[Tuple[int, int]] = []
    i = 0
    n = len(raw)
    while i < n:
        end = _try_consume_pinyin(raw, i, q)
        if end is not None and end > i:
            if whole_word:
                # 整词：命中段两侧不应紧贴可拼音字符
                left_ok = i == 0 or not char_pinyin(raw[i - 1])[0]
                right_ok = end >= n or not char_pinyin(raw[end])[0]
                if not (left_ok and right_ok):
                    i += 1
                    continue
            ranges.append((i, end))
            i = end
            continue
        i += 1
    return ranges

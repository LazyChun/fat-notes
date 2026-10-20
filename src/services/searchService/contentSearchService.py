# 内容搜索服务
import os
import re
import json
import fnmatch
from typing import List, Dict, Any, Optional
from fastapi import APIRouter
from pydantic import BaseModel
from d_types import Resp
from services import configService, fileService
from services.blocksboardService.blocksboardService import get_book_path
from services.searchService.pinyinMatch import (
    find_pinyin_ranges,
    looks_like_latin_query,
)
from utils import block as blockUtils
from locales import t as i18n_t

contentSearchApp = APIRouter()

class ContentSearchInput(BaseModel):
    keyword: str
    filesInclude: str = ""
    filesExclude: str = ""
    matchCase: bool = False
    useRegex: bool = False
    matchWholeWord: bool = False

def compile_file_filter(pattern_text: str, label: str):
    """
    文件过滤规则支持三种写法：
    1. 正则显式模式：re:xxx 或 /xxx/
    2. 通配符模式：包含 * 或 ?，如 *.json、note-??.json
    3. 兼容旧行为：其他情况按正则处理
    """
    pattern_text = (pattern_text or "").strip()
    if not pattern_text:
        return None

    # 显式正则：re:...
    if pattern_text.startswith("re:"):
        regex_text = pattern_text[3:]
        try:
            return re.compile(regex_text)
        except Exception:
            raise ValueError(i18n_t("errors.invalid_regular_expression_in", detail=label))

    # 显式正则：/.../
    if len(pattern_text) >= 2 and pattern_text.startswith("/") and pattern_text.endswith("/"):
        regex_text = pattern_text[1:-1]
        try:
            return re.compile(regex_text)
        except Exception:
            raise ValueError(i18n_t("errors.invalid_regular_expression_in", detail=label))

    # 通配符：* 和 ?
    if "*" in pattern_text or "?" in pattern_text:
        wildcard_regex = fnmatch.translate(pattern_text)
        return re.compile(wildcard_regex)

    # 兼容旧行为：默认按正则处理
    try:
        return re.compile(pattern_text)
    except Exception:
        raise ValueError(
            i18n_t("errors.invalid_format_use_a_wildcard_or_a_regex_re_xxx", detail=label)
        )

def extract_rich_text_content(nodes) -> str:
    """提取富文本节点中的纯文本"""
    if not isinstance(nodes, list):
        return ""
    text_parts = []
    for node in nodes:
        if isinstance(node, dict):
            if "text" in node:
                text_parts.append(str(node["text"]))
            if "children" in node:
                text_parts.append(extract_rich_text_content(node["children"]))
    return "".join(text_parts)


def _as_dict(value) -> dict:
    return value if isinstance(value, dict) else {}


def _option_text(options: dict, key: str) -> str:
    """读取 options.xxx.content。字段缺失或显式为 null 时按空文本处理。"""
    content = _as_dict(options.get(key)).get("content")
    if isinstance(content, str):
        return content
    return ""


def _board_name_results(
    pattern,
    board_id: str,
    board_name: str,
    widgets: list,
    *,
    pinyin_keyword: Optional[str] = None,
    match_whole_word: bool = False,
) -> list:
    matched_fields = _collect_line_matches(
        pattern,
        board_name,
        "boardName",
        pinyin_keyword=pinyin_keyword,
        match_whole_word=match_whole_word,
    )
    if not matched_fields:
        return []
    first_widget = next((item for item in widgets if isinstance(item, dict)), None)
    widget_id = first_widget.get("id") if isinstance(first_widget, dict) else board_id
    widget_type = first_widget.get("type", "") if isinstance(first_widget, dict) else ""
    return [{
        "boardId": board_id,
        "boardName": board_name,
        "widgetId": widget_id,
        "widgetType": widget_type,
        "widgetName": board_name,
        "matchedFields": matched_fields,
    }]


def _collect_line_matches(
    pattern,
    text: str,
    field_name: str,
    *,
    pinyin_keyword: Optional[str] = None,
    match_whole_word: bool = False,
) -> list:
    if not text:
        return []
    matched_fields = []
    for i, line in enumerate(text.split("\n")):
        line_matches = list(pattern.finditer(line))
        ranges = [{"start": m.start(), "end": m.end()} for m in line_matches]
        # 正则未命中时，尝试拼音/首字母（仅拉丁查询；正则模式关闭）
        if not ranges and pinyin_keyword:
            ranges = [
                {"start": start, "end": end}
                for start, end in find_pinyin_ranges(
                    line,
                    pinyin_keyword,
                    whole_word=match_whole_word,
                )
            ]
        if not ranges:
            continue
        matched_fields.append({
            "field": field_name,
            "line": i + 1,
            "text": line,
            "matches": ranges,
        })
    return matched_fields

@contentSearchApp.post("/content", response_model=Resp)
async def search_content(input: ContentSearchInput):
    raw_keyword = input.keyword
    if not raw_keyword:
        return Resp.ok([])

    keyword = raw_keyword
    if input.matchWholeWord and not input.useRegex:
        # Use regex to match whole words
        keyword = r'\b' + re.escape(keyword) + r'\b'
    elif not input.useRegex:
        # Escape string if not regex
        keyword = re.escape(keyword)

    flags = 0
    if not input.matchCase:
        flags = re.IGNORECASE

    try:
        pattern = re.compile(keyword, flags)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_regular_expression"))

    # 开启正则时不走拼音；拉丁查询才启用拼音/首字母匹配
    pinyin_keyword = (
        raw_keyword
        if (not input.useRegex and looks_like_latin_query(raw_keyword))
        else None
    )

    try:
        include_pattern = compile_file_filter(input.filesInclude, "包含文件")
        exclude_pattern = compile_file_filter(input.filesExclude, "排除文件")
    except ValueError as e:
        return Resp.fail(str(e))

    book_path = get_book_path()
    fat_files_path = os.path.join(book_path, "fatFiles")
    
    if not os.path.exists(fat_files_path):
        return Resp.ok([])

    results = []

    def collect(text: str, field_name: str) -> list:
        return _collect_line_matches(
            pattern,
            text,
            field_name,
            pinyin_keyword=pinyin_keyword,
            match_whole_word=input.matchWholeWord,
        )

    # 遍历所有板文件
    for filename in os.listdir(fat_files_path):
        if not filename.endswith(".json"):
            continue
            
        board_id = filename[:-5]
        file_path = os.path.join(fat_files_path, filename)
        
        try:
            board_data = fileService.read_json_to_dict(file_path)
            if not isinstance(board_data, dict):
                continue
                
            board_name = str(board_data.get("name", "") or "")
            # 文件过滤仅匹配“文件名维度”，不匹配任何内容字段
            file_name_candidates = [
                board_name,   # 用户可见文件名
                board_id,     # 文件 id（不含后缀）
                filename,     # 真实文件名（含 .json）
            ]
            if include_pattern and not any(include_pattern.search(name) for name in file_name_candidates):
                continue
            if exclude_pattern and any(exclude_pattern.search(name) for name in file_name_candidates):
                continue
            widgets = blockUtils.get_blocks(blockUtils.normalize_board(board_data) or board_data)
            file_results = []

            for w in widgets:
                if not isinstance(w, dict):
                    continue
                try:
                    w_id = w.get("id")
                    w_type = w.get("type", "")
                    name = blockUtils.get_title(w)
                    defaultTitle = str(w.get("defaultTitle") or "")

                    options = blockUtils.get_options(w)
                    markdown_content = _option_text(options, "markdown")
                    text_content = _option_text(options, "text")
                    rich_text_nodes = _as_dict(options.get("richText")).get("content", [])
                    rich_text_content = extract_rich_text_content(rich_text_nodes)
                    ai_marks_desc = str(_as_dict(w.get("aiMarks")).get("description") or "")

                    matched_fields = []
                    matched_fields.extend(collect(name, "title"))
                    matched_fields.extend(collect(defaultTitle, "defaultTitle"))
                    matched_fields.extend(collect(markdown_content, "markdown.content"))
                    matched_fields.extend(collect(text_content, "text.content"))
                    matched_fields.extend(collect(rich_text_content, "richText.content"))
                    matched_fields.extend(collect(ai_marks_desc, "aiMarks.description"))

                    if matched_fields:
                        file_results.append({
                            "boardId": board_id,
                            "boardName": board_name,
                            "widgetId": w_id,
                            "widgetType": w_type,
                            "widgetName": name or defaultTitle or w_type,
                            "matchedFields": matched_fields
                        })
                except Exception as widget_error:
                    print(f"搜索卡片出错: {file_path}, 卡片: {w.get('id')}, 错误: {widget_error}")
                    continue

            # 页面名本身命中、但页面里没有卡片命中时，仍把这个页面列出来
            if not file_results:
                file_results.extend(
                    _board_name_results(
                        pattern,
                        board_id,
                        board_name,
                        widgets,
                        pinyin_keyword=pinyin_keyword,
                        match_whole_word=input.matchWholeWord,
                    )
                )
            results.extend(file_results)
                    
        except Exception as e:
            print(f"搜索文件出错: {file_path}, 错误: {e}")
            continue

    return Resp.ok(results)

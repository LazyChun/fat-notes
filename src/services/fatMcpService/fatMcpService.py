import copy
from typing import Any, Dict, List, Tuple

from services import configService
from utils.terminal import TERMINAL_EXEC_CODE as _TERMINAL_EXEC_CODE

# 实际后端地址（端口由主进程启动时注入环境变量，被占用时会自动切换）
DEFAULT_MCP_API_BASE_URL = f"http://127.0.0.1:{configService.get_runtime_server_port()}"


def _build_default_tools() -> List[Dict[str, Any]]:
    return [
        {
            "id": "system.board.create",
            "name": "创建文件",
            "description": "创建新的文件（面板）",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "board"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/board/createBoard",
                "method": "post",
                "inParams": [
                    {"id": "name", "name": "文件名", "dataType": "string", "required": True},
                    {"id": "parentId", "name": "父级文件ID", "dataType": "string"},
                    {"id": "type", "name": "文件类型", "dataType": "string", "value": "board", "required": True},
                    {"id": "activeCatalog", "name": "激活目录ID", "dataType": "string"},
                ],
            },
        },
        {
            "id": "system.board.edit",
            "name": "编辑文件",
            "description": "编辑文件（面板）基础信息和卡片列表",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "board"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/board/editBoard",
                "method": "post",
                "inParams": [
                    {"id": "id", "name": "文件ID", "dataType": "string", "required": True},
                    {"id": "name", "name": "文件名", "dataType": "string", "required": True},
                    {"id": "type", "name": "文件类型", "dataType": "string", "required": True},
                    {"id": "blocks", "name": "卡片列表", "dataType": "object", "value": "[]", "required": True},
                ],
            },
        },
        {
            "id": "system.board.delete",
            "name": "删除文件",
            "description": "删除文件（面板）",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "board"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/board/deleteBoard",
                "method": "post",
                "inParams": [
                    {"id": "id", "name": "文件ID", "dataType": "string", "required": True},
                ],
            },
        },
        {
            "id": "system.block.create",
            "name": "创建卡片",
            "description": (
                "在文件中创建卡片（组件、图表）。"
                "调用前先用「查询卡片配置说明」拿到该卡片的 type、layout、请求参数、属性和公共配置，再按 createExample 填写。"
                "请求参数对应 reqParams，属性对应 options，公共配置对应 commonOptions。"
                "不要用终端读本地文件，也不要到别的插件里搜索卡片格式。"
                "用户没有指明放在哪个文件时，所属文件ID 使用系统提示里「当前选中并激活的文件」的 id，"
                "直接创建，不要先获取文件列表来猜测目标文件，也不要新建文件。"
                "用户明确说出了别的文件名，或用 @ 指定了文件时，才使用那个文件的 id。"
            ),
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "block"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/block/addBlock",
                "method": "post",
                "inParams": [
                    {"id": "title", "name": "卡片标题", "dataType": "string"},
                    {"id": "showTitle", "name": "是否显示标题", "dataType": "boolean"},
                    {"id": "layout", "name": "位置", "dataType": "object", "required": True},
                    {"id": "type", "name": "卡片类型", "dataType": "string", "required": True},
                    {"id": "defaultTitle", "name": "默认标题", "dataType": "string"},
                    {
                        "id": "boardId",
                        "name": "所属文件ID",
                        "description": "卡片所在文件的 id。用户未指明文件时，填当前选中并激活的文件 id。",
                        "dataType": "string",
                        "required": True,
                    },
                    {"id": "parentId", "name": "父卡片ID", "dataType": "string"},
                    {"id": "reqParams", "name": "请求参数", "dataType": "object", "value": "{}", "required": True},
                    {"id": "options", "name": "属性", "dataType": "object", "value": "{}", "required": True},
                    {"id": "commonOptions", "name": "公共配置", "dataType": "object", "value": "{}"},
                    {"id": "aiMarks", "name": "AI标记", "dataType": "object"},
                ],
            },
        },
        {
            "id": "system.block.configDoc",             
            "name": "查询卡片配置说明",
            "description": (
                "查询一张卡片的配置格式，供创建或编辑时填写卡片类型、位置、请求参数、属性和公共配置。"
                "用户要某种图或组件时先调用本工具：关键词填用户说的名字，例如趋势图、饼图、文本。"
                "知道 type 时传卡片类型，例如 fat-charts.trend 或 line。"
                "不传参数时只返回目录（类型、标题、简介）。"
                "传入卡片类型或关键词且只命中少量卡片时，返回字段说明和 createExample。"
                "趋势图、时序图用关键词「趋势图」，对应插件卡片 fat-charts.trend，不是内置折线图 line。"
                "插件注册的卡片也会出现在这里。不要用终端，也不要调用别的插件的搜索工具来猜格式。"
            ),
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "block"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/block/getConfigDoc",
                "method": "post",
                "inParams": [
                    {
                        "id": "type",
                        "name": "卡片类型",
                        "description": "卡片 type。例如 fat-charts.trend、line、text。知道类型时优先传这个。",
                        "dataType": "string",
                    },
                    {
                        "id": "keyword",
                        "name": "关键词",
                        "description": "按标题、用途、别名搜索。例如趋势图、饼图、文本。未传卡片类型时使用。",
                        "dataType": "string",
                    },
                ],
            },
        },
        {
            "id": "system.block.edit",
            "name": "编辑卡片",
            "description": "编辑已有卡片",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "block"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/block/editBlock",
                "method": "post",
                "inParams": [
                    {"id": "id", "name": "卡片ID", "dataType": "string", "required": True},
                    {"id": "title", "name": "卡片标题", "dataType": "string"},
                    {"id": "showTitle", "name": "是否显示标题", "dataType": "boolean"},
                    {"id": "layout", "name": "位置", "dataType": "object", "required": True},
                    {"id": "type", "name": "卡片类型", "dataType": "string", "required": True},
                    {"id": "defaultTitle", "name": "默认标题", "dataType": "string"},
                    {"id": "boardId", "name": "所属文件ID", "dataType": "string", "required": True},
                    {"id": "parentId", "name": "父卡片ID", "dataType": "string"},
                    {"id": "reqParams", "name": "请求参数", "dataType": "object", "value": "{}", "required": True},
                    {"id": "options", "name": "属性", "dataType": "object", "value": "{}", "required": True},
                    {"id": "commonOptions", "name": "公共配置", "dataType": "object", "value": "{}"},
                    {"id": "aiMarks", "name": "AI标记", "dataType": "object"},
                ],
            },
        },
        {
            "id": "system.block.delete",
            "name": "删除卡片",
            "description": "删除卡片",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "block"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/block/deleteBlock",
                "method": "post",
                "inParams": [
                    {"id": "id", "name": "卡片ID", "dataType": "string", "required": True},
                    {"id": "boardId", "name": "所属文件ID", "dataType": "string", "required": True},
                ],
            },
        },
        {
            "id": "system.catalog.move",
            "name": "移动目录",
            "description": "移动目录位置（书籍目录）",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "book"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/book/moveCatalog",
                "method": "post",
                "inParams": [
                    {"id": "originalId", "name": "拖动文件ID", "dataType": "string", "required": True},
                    {"id": "targetId", "name": "目标文件ID", "dataType": "string", "required": True},
                    {"id": "dropToGap", "name": "是否同级移动", "dataType": "boolean", "required": True},
                    {"id": "dropPostion", "name": "放置位置", "dataType": "number", "required": True},
                ],
            },
        },
        {
            "id": "system.terminal.exec",
            "name": "执行终端命令",
            "description": "在本地控制台（终端）执行一条 shell 命令，并返回 stdout、stderr 和退出码",
            "type": "pyFunc",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "terminal"],
            "conf": {
                "entry": "execTerminalCmd",
                "code": _TERMINAL_EXEC_CODE,
                "inParams": [
                    {"id": "command", "name": "命令", "dataType": "string", "required": True},
                    {"id": "cwd", "name": "工作目录", "dataType": "string"},
                    {"id": "timeout", "name": "超时秒数", "dataType": "number", "value": 60},
                ],
            },
        },
        {
            "id": "system.extension.installFromRepo",
            "name": "从仓库安装插件",
            "description": (
                "用户给出 GitHub 或 Gitee 仓库地址并要求安装对应插件时调用。"
                "读取仓库根目录 funcs.json 的 id、type、version、code、packageFile，"
                "下载该版本的 Release zip 并安装。"
                "地址示例：https://gitee.com/owner/repo 。"
                "只支持 GitHub 和 Gitee，不要改用终端克隆仓库。"
            ),
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "extension"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/extension/installFromRepo",
                "method": "post",
                "timeout": 300,
                "inParams": [
                    {
                        "id": "repoUrl",
                        "name": "仓库地址",
                        "description": "GitHub 或 Gitee 仓库主页，例如 https://gitee.com/owner/repo",
                        "dataType": "string",
                        "required": True,
                    },
                ],
            },
        },
        {
            "id": "system.book.pageInfos",
            "name": "获取当前书籍目录|获取当前文件列表",
            "description": "获取当前打开的书籍的目录结构信息|获取当前文件列表",
            "type": "requestUrl",
            "enable": True,
            "isSystem": True,
            "editable": False,
            "tags": ["system", "fat-notes", "book"],
            "conf": {
                "url": f"{DEFAULT_MCP_API_BASE_URL}/app/book/currentBook/pagInfos",
                "method": "post",
                "inParams": [],
            },
        },
    ]


DEFAULT_SYSTEM_MCP_TOOLS: List[Dict[str, Any]] = _build_default_tools()


def get_default_mcp_tools() -> List[Dict[str, Any]]:
    return copy.deepcopy(DEFAULT_SYSTEM_MCP_TOOLS)


def merge_default_mcp_tools(tools: Any) -> Tuple[List[Dict[str, Any]], bool]:
    changed = False
    normalized_tools: List[Dict[str, Any]] = []
    if isinstance(tools, list):
        for item in tools:
            if isinstance(item, dict):
                normalized_tools.append(dict(item))
            else:
                changed = True
    else:
        changed = True

    defaults = get_default_mcp_tools()
    default_ids = {str(t.get("id") or "").strip() for t in defaults}

    first_by_id: Dict[str, Dict[str, Any]] = {}
    for item in normalized_tools:
        item_id = str(item.get("id") or "").strip()
        if not item_id:
            continue
        if item_id in first_by_id:
            changed = True
            continue
        first_by_id[item_id] = item

    merged: List[Dict[str, Any]] = []
    for default_item in defaults:
        item_id = str(default_item.get("id") or "").strip()
        existed = first_by_id.get(item_id)
        if existed is None:
            merged.append(copy.deepcopy(default_item))
            changed = True
            continue

        next_item = dict(existed)
        user_enable = existed.get("enable")
        next_item.update(copy.deepcopy(default_item))
        if user_enable is not None:
            next_item["enable"] = user_enable
        if next_item != existed:
            changed = True
        merged.append(next_item)

    for item in normalized_tools:
        item_id = str(item.get("id") or "").strip()
        if not item_id or item_id in default_ids:
            continue
        if any(item_id == str(t.get("id") or "").strip() for t in merged):
            changed = True
            continue
        merged.append(item)

    return merged, changed

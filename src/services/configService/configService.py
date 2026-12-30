import os
import json
import re
import shutil
import uuid
from typing import Optional, Union
# 旧版配置放在 Program Files，普通用户没有写权限
LEGACY_CONFIG_FOLDER = "C:/Program Files/FatNotes"
LEGACY_CONFIG_FILE = os.path.join(LEGACY_CONFIG_FOLDER, "config.json")

def user_config_dir():
    base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
    return os.path.join(base, "FatNotes")

def user_config_file():
    return os.path.join(user_config_dir(), "config.json")

def _pick_config_file():
    user_file = user_config_file()
    if os.path.isfile(user_file):
        return user_file
    if os.path.isfile(LEGACY_CONFIG_FILE):
        return LEGACY_CONFIG_FILE
    return user_file

# 实际读写的配置文件。Program Files 不可写时会改到用户目录。
config_absolute_path = _pick_config_file()
config_folder_path = os.path.dirname(config_absolute_path)

# 后端服务默认端口
DEFAULT_SERVER_PORT = 8022
# UI服务器默认端口
DEFAULT_UI_SERVER_PORT = 8888

# 默认工作区目录（用户主目录下的 FatNotes 文件夹，不再写死绝对路径）
DEFAULT_WORKSPACE_FOLDER = os.path.join(os.path.expanduser("~"), "FatNotes")
# 新建工作区时未填写书籍名，使用这个名称
DEFAULT_BOOK_NAME = "myBook"
# 工作区里记录默认书籍名的文件
WORKSPACE_META_FILE = os.path.join("confs", "workspace.json")
_INVALID_BOOK_NAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
_WINDOWS_RESERVED_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    *(f"COM{i}" for i in range(1, 10)),
    *(f"LPT{i}" for i in range(1, 10)),
}
# 最近打开工作区的最大记录数
MAX_RECENT_OPENED_FOLDERS = 10
# 工作区基础子目录（打开/切换工作区时自动创建，保证空文件夹可用）
WORKSPACE_SUB_FOLDERS = [
    "books", "confs", "dbs", "flows", "kbs", "memories", "skills",
    "mcp/tools", "mcp/servers", "funcs", "apps", "bespokePlugins",
    "audios", "videos", "images",
]

# 默认配置
default_config = {
    # 后端服务启动端口（-1 表示自动：使用默认端口，被占用时自动切换）
    "serverPort": -1,
    # UI服务器启动端口（-1 表示自动：使用默认端口，被占用时自动切换）
    "uiPort": -1,
    # 远程版本文件。version 为不带 v 的版本号，例如 0.1.0
    "versionUrl": "https://raw.giteeusercontent.com/lazychun/fat-notes/raw/master/version.json",
    # 安装包地址。{version} 替换为不带 v 的版本号
    "lastAppSetupUrl": "https://gitee.com/lazychun/fat-notes/releases/download/v{version}/FatNotes-Setup-{version}.exe",
    # 当前打开的工作区文件夹
    "lastClosedFolder": DEFAULT_WORKSPACE_FOLDER,
    # 最近打开过的文件夹
    "recentOpenedFolders":[],
    # 当前书籍名（仅作没有工作区记录时的回退；各工作区以 confs/workspace.json 为准）
    "currentOpeningBook": DEFAULT_BOOK_NAME,
    # 当前数据目录状态配置
    "catalogs_conf":"filesCatalogs",
    # 隐藏的ActivityBar菜单项
    "hiddenActivityBarMenus": [],
    # ActivityBar菜单项排序
    "activityBarMenuOrder": [],
    # 外框与浮层各项颜色的推荐色。key 为颜色项，value 最多 64 个；缺省项使用内置色板
    "recommendColors": {},
    # 新建卡片的外框与浮层默认样式。panel 为外框，tooltip 为浮层；缺省项使用内置默认值
    "componentStyleDefaults": {},
    # 是否显示看板事件连线
    "showEventLinkLines": True,
    # 大屏预览与轮播。previewEnabled / carouselEnabled 控制右上角入口，carousels 为轮播列表
    "bigScreen": {
        "previewEnabled": False,
        "carouselEnabled": False,
        "carousels": [],
    },
    # 文件导出。pdfEnabled / imageEnabled 控制右上角导出入口，默认都不开启
    "fileExport": {
        "pdfEnabled": False,
        "imageEnabled": False,
    },
}

# 推荐颜色数量上限
MAX_RECOMMEND_COLORS = 64

# 程序配置管理
common_config = dict()

def _write_config_file(path, config):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as wf:
        wf.write(json.dumps(config, indent=2, ensure_ascii=False))

def _save_common_config(config):
    global config_absolute_path, config_folder_path
    try:
        _write_config_file(config_absolute_path, config)
    except PermissionError:
        # Program Files 下的旧配置普通用户写不了，改存到本地用户目录
        config_absolute_path = user_config_file()
        config_folder_path = os.path.dirname(config_absolute_path)
        _write_config_file(config_absolute_path, config)

def writeDefaultConfig():
    _save_common_config(default_config)

# 获取通用配置
def get_common_config():
    global common_config, config_absolute_path, config_folder_path
    if not common_config:
        config_absolute_path = _pick_config_file()
        config_folder_path = os.path.dirname(config_absolute_path)
        try:
            with open(config_absolute_path, "r", encoding="utf-8") as f:
                common_config = json.load(f)
        except FileNotFoundError:
            writeDefaultConfig()
            common_config = default_config
        except json.JSONDecodeError:
            common_config = dict(default_config)
        return common_config
    return common_config

# 获取配置的后端服务启动端口（-1 表示自动：使用默认端口，被占用时自动切换）
def get_server_port():
    config = get_common_config()
    try:
        return int(config.get('serverPort', -1))
    except (TypeError, ValueError):
        return -1

# 设置后端服务启动端口（-1 表示自动），重启应用后生效
def set_server_port(port):
    config = get_common_config()
    config["serverPort"] = int(port)
    _save_common_config(config)

# 获取运行时实际的后端服务端口（由主进程启动时通过环境变量 FAT_SERVER_PORT 注入，
# 端口被占用时主进程会自动切换为可用端口）
def get_runtime_server_port():
    try:
        return int(os.environ.get('FAT_SERVER_PORT') or DEFAULT_SERVER_PORT)
    except (TypeError, ValueError):
        return DEFAULT_SERVER_PORT

# 获取配置的UI服务器启动端口（-1 表示自动：使用默认端口，被占用时自动切换）
def get_ui_port():
    config = get_common_config()
    try:
        return int(config.get('uiPort', -1))
    except (TypeError, ValueError):
        return -1

# 设置UI服务器启动端口（-1 表示自动），重启应用后生效
def set_ui_port(port):
    config = get_common_config()
    config["uiPort"] = int(port)
    _save_common_config(config)

def _expand_short_hex(value: str) -> str:
    if len(value) == 4:
        return "#" + "".join(ch * 2 for ch in value[1:])
    return value

def normalize_recommend_colors(colors) -> list:
    """校验并去重推荐色，只保留 #RGB / #RRGGBB / #RRGGBBAA，最多 64 个。"""
    if not isinstance(colors, list):
        return []
    result = []
    seen = set()
    for item in colors:
        if not isinstance(item, str):
            continue
        value = item.strip()
        if len(value) not in (4, 7, 9) or not value.startswith("#"):
            continue
        hex_body = value[1:]
        if any(ch not in "0123456789abcdefABCDEF" for ch in hex_body):
            continue
        value = _expand_short_hex(value).upper()
        if value in seen:
            continue
        seen.add(value)
        result.append(value)
        if len(result) >= MAX_RECOMMEND_COLORS:
            break
    return result

# 可单独配置的颜色项：外框与浮层
RECOMMEND_COLOR_SLOTS = (
    "panel.bg",
    "panel.title",
    "panel.border",
    "tooltip.bg",
    "tooltip.activeFont",
    "tooltip.font",
    "tooltip.border",
)

def normalize_recommend_color_map(raw) -> dict:
    """按颜色项整理推荐色。旧的数组配置忽略，缺省项不写入。"""
    if not isinstance(raw, dict):
        return {}
    result = {}
    for key in RECOMMEND_COLOR_SLOTS:
        if key not in raw:
            continue
        result[key] = normalize_recommend_colors(raw.get(key))
    return result

# 获取外框与浮层各项的推荐颜色
def get_recommend_colors() -> dict:
    config = get_common_config()
    return normalize_recommend_color_map(config.get("recommendColors") or {})

# 保存外框与浮层各项的推荐颜色
def set_recommend_colors(colors) -> dict:
    normalized = normalize_recommend_color_map(colors)
    config = get_common_config()
    config["recommendColors"] = normalized
    _save_common_config(config)
    return normalized

# 组件默认样式中允许保存的字段，与前端 commonOptions / commonOptions.tooltip 保持一致
COMPONENT_STYLE_KEYS = {
    "panel": (
        "bgColor", "titleAlign", "titleColor", "titleBold", "titleItalic",
        "showShadow", "shadow", "padding", "border", "radius",
    ),
    "tooltip": (
        "show", "type", "bgColor", "color", "fontFamily", "bold", "italic",
        "activeColor", "activeFontFamily", "activeBold", "activeItalic",
        "showShadow", "boxShadow", "padding", "border", "radius",
    ),
}

def normalize_component_style(raw) -> dict:
    """只保留外框与浮层的已知字段，未配置的分组不写入。"""
    if not isinstance(raw, dict):
        return {}
    result = {}
    for section, keys in COMPONENT_STYLE_KEYS.items():
        value = raw.get(section)
        if not isinstance(value, dict):
            continue
        picked = {key: value[key] for key in keys if value.get(key) is not None}
        if picked:
            result[section] = picked
    return result

# 获取新建卡片的外框与浮层默认样式
def get_component_style() -> dict:
    config = get_common_config()
    return normalize_component_style(config.get("componentStyleDefaults") or {})

# 保存新建卡片的外框与浮层默认样式
def set_component_style(style) -> dict:
    normalized = normalize_component_style(style)
    config = get_common_config()
    config["componentStyleDefaults"] = normalized
    _save_common_config(config)
    return normalized

# 是否显示看板事件连线。未配置时默认显示
def get_show_event_link_lines() -> bool:
    config = get_common_config()
    return config.get("showEventLinkLines", True) is not False

# 保存看板事件连线的显示状态
def set_show_event_link_lines(show: bool) -> bool:
    value = bool(show)
    config = get_common_config()
    config["showEventLinkLines"] = value
    _save_common_config(config)
    return value

# 大屏轮播数量与单个轮播里的文件数量上限
MAX_BIG_SCREEN_CAROUSELS = 50
MAX_BIG_SCREEN_FILES = 100
MAX_BIG_SCREEN_NAME = 64
MIN_BIG_SCREEN_INTERVAL = 1
MAX_BIG_SCREEN_INTERVAL = 86400

def _empty_big_screen() -> dict:
    return {
        "previewEnabled": False,
        "carouselEnabled": False,
        "carousels": [],
    }

def normalize_big_screen(raw) -> dict:
    """整理大屏配置：开关、轮播名称、切换间隔和文件顺序。"""
    if not isinstance(raw, dict):
        return _empty_big_screen()
    carousels = []
    seen_ids = set()
    for item in raw.get("carousels") or []:
        if not isinstance(item, dict):
            continue
        carousel_id = str(item.get("id") or "").strip()
        if not carousel_id or carousel_id in seen_ids:
            carousel_id = str(uuid.uuid4())
        seen_ids.add(carousel_id)
        name = str(item.get("name") or "").strip()[:MAX_BIG_SCREEN_NAME]
        if not name:
            continue
        try:
            interval = int(item.get("interval") or 10)
        except (TypeError, ValueError):
            interval = 10
        interval = max(MIN_BIG_SCREEN_INTERVAL, min(MAX_BIG_SCREEN_INTERVAL, interval))
        file_ids = []
        seen_files = set()
        for file_id in item.get("fileIds") or []:
            file_id = str(file_id or "").strip()
            if not file_id or file_id in seen_files:
                continue
            seen_files.add(file_id)
            file_ids.append(file_id)
            if len(file_ids) >= MAX_BIG_SCREEN_FILES:
                break
        carousels.append({
            "id": carousel_id,
            "name": name,
            "interval": interval,
            "fileIds": file_ids,
        })
        if len(carousels) >= MAX_BIG_SCREEN_CAROUSELS:
            break
    return {
        "previewEnabled": raw.get("previewEnabled") is True,
        "carouselEnabled": raw.get("carouselEnabled") is True,
        "carousels": carousels,
    }

# 获取大屏预览与轮播配置
def get_big_screen() -> dict:
    config = get_common_config()
    return normalize_big_screen(config.get("bigScreen") or {})

# 保存大屏预览与轮播配置
def set_big_screen(raw) -> dict:
    normalized = normalize_big_screen(raw)
    config = get_common_config()
    config["bigScreen"] = normalized
    _save_common_config(config)
    return normalized

def _empty_file_export() -> dict:
    return {
        "pdfEnabled": False,
        "imageEnabled": False,
    }

def normalize_file_export(raw) -> dict:
    """整理文件导出配置：只保留 PDF 和图片两个开关。"""
    if not isinstance(raw, dict):
        return _empty_file_export()
    return {
        "pdfEnabled": raw.get("pdfEnabled") is True,
        "imageEnabled": raw.get("imageEnabled") is True,
    }

# 获取文件导出开关
def get_file_export() -> dict:
    config = get_common_config()
    return normalize_file_export(config.get("fileExport") or {})

# 保存文件导出开关
def set_file_export(raw) -> dict:
    normalized = normalize_file_export(raw)
    config = get_common_config()
    config["fileExport"] = normalized
    _save_common_config(config)
    return normalized

# 获取运行时实际的UI服务器端口（由主进程启动时通过环境变量 FAT_UI_PORT 注入，
# 端口被占用时主进程会自动切换为可用端口）
def get_runtime_ui_port():
    try:
        return int(os.environ.get('FAT_UI_PORT') or DEFAULT_UI_SERVER_PORT)
    except (TypeError, ValueError):
        return DEFAULT_UI_SERVER_PORT

def _plain_app_version(last_app_version: str) -> str:
    version = str(last_app_version or "").strip()
    if version[:1].lower() == "v":
        version = version[1:]
    return version

# 获取远程版本url
def get_remote_version_url():
    version_url = default_config["versionUrl"]
    return version_url+f'?refresh={uuid.uuid4().__str__()}' 

# 获取远程安装包路径
def get_remote_last_app_setup_url(lastAppVersion:str):
    version = _plain_app_version(lastAppVersion)
    return default_config["lastAppSetupUrl"].replace("{version}", version)

# 获取上次关闭的文件路径
def get_last_closed_folder():
    config = get_common_config()
    fold_url = config.get("lastClosedFolder") or default_config["lastClosedFolder"]
    return os.path.normpath(fold_url)

def _write_json_file(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as wf:
        wf.write(json.dumps(data, ensure_ascii=False, indent=2))


def _read_json_file(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


# 去掉不能作为文件夹名的字符；无法使用时返回空字符串
def clean_book_name(name: Optional[str]) -> str:
    raw = str(name or "").strip().rstrip(". ")
    if not raw or raw in (".", ".."):
        return ""
    cleaned = _INVALID_BOOK_NAME_CHARS.sub("", raw).strip().rstrip(". ")
    if not cleaned or cleaned in (".", ".."):
        return ""
    if cleaned.upper() in _WINDOWS_RESERVED_NAMES:
        return ""
    return cleaned[:64]


def normalize_book_name(name: Optional[str]) -> str:
    return clean_book_name(name) or DEFAULT_BOOK_NAME


def _workspace_meta_path(folder_path: str) -> str:
    return os.path.normpath(os.path.join(folder_path, WORKSPACE_META_FILE))


def _read_workspace_book(folder_path: str) -> str:
    data = _read_json_file(_workspace_meta_path(folder_path))
    if not isinstance(data, dict):
        return ""
    return clean_book_name(data.get("defaultBook"))


def _read_workspace_meta(folder_path: str):
    data = _read_json_file(_workspace_meta_path(folder_path))
    if not isinstance(data, dict):
        return {}
    return data


def _write_workspace_meta(folder_path: str, data: dict):
    _write_json_file(_workspace_meta_path(folder_path), data or {})


def _write_workspace_book(folder_path: str, book_name: str):
    data = _read_workspace_meta(folder_path)
    data["defaultBook"] = book_name
    _write_workspace_meta(folder_path, data)


def _list_book_dir_names(folder_path: str):
    books_root = os.path.join(folder_path, "books")
    if not os.path.isdir(books_root):
        return []
    names = []
    try:
        for name in os.listdir(books_root):
            if not name or name.startswith("."):
                continue
            if os.path.isdir(os.path.join(books_root, name)):
                names.append(name)
    except Exception:
        return []
    return names


def _match_book_name(names, wanted: str) -> str:
    if not wanted:
        return ""
    wanted_key = os.path.normcase(wanted)
    for name in names:
        if os.path.normcase(name) == wanted_key:
            return name
    return ""


def _ordered_book_names(folder_path: str):
    """按 workspace.json 的 bookOrder 排列；未记录的书追加到末尾。"""
    names = _list_book_dir_names(folder_path)
    if not names:
        return []
    meta = _read_workspace_meta(folder_path)
    order = meta.get("bookOrder")
    if not isinstance(order, list):
        return sorted(names, key=lambda item: os.path.normcase(item))
    name_map = {os.path.normcase(n): n for n in names}
    result = []
    seen = set()
    for item in order:
        key = os.path.normcase(clean_book_name(item) or "")
        if key and key in name_map and key not in seen:
            result.append(name_map[key])
            seen.add(key)
    for name in sorted(names, key=lambda item: os.path.normcase(item)):
        key = os.path.normcase(name)
        if key not in seen:
            result.append(name)
            seen.add(key)
    return result


def _save_book_order(folder_path: str, names):
    clean_names = []
    seen = set()
    for item in names or []:
        name = clean_book_name(item)
        if not name:
            continue
        key = os.path.normcase(name)
        if key in seen:
            continue
        seen.add(key)
        clean_names.append(name)
    data = _read_workspace_meta(folder_path)
    data["bookOrder"] = clean_names
    _write_workspace_meta(folder_path, data)


def _replace_book_name_in_order(folder_path: str, old_name: str, new_name: str):
    """只改 workspace.json 里的 bookOrder，不依赖磁盘目录（须在 os.rename 之前调用）。"""
    meta = _read_workspace_meta(folder_path)
    order = meta.get("bookOrder")
    old_key = os.path.normcase(old_name)
    new_key = os.path.normcase(new_name)
    if isinstance(order, list) and order:
        replaced = []
        seen = set()
        for item in order:
            name = clean_book_name(item)
            if not name:
                continue
            key = os.path.normcase(name)
            if key == old_key:
                name = new_name
                key = new_key
            if key in seen:
                continue
            seen.add(key)
            replaced.append(name)
        if new_key not in seen:
            replaced.append(new_name)
        _save_book_order(folder_path, replaced)
        return
    # 尚无排序记录时，按当前目录顺序写入，并把旧名换成新名
    names = _ordered_book_names(folder_path)
    replaced = [
        new_name if os.path.normcase(n) == old_key else n for n in names
    ]
    if not any(os.path.normcase(n) == new_key for n in replaced):
        replaced.append(new_name)
    _save_book_order(folder_path, replaced)


def _remove_book_name_from_order(folder_path: str, book_name: str):
    names = [
        name
        for name in _ordered_book_names(folder_path)
        if os.path.normcase(name) != os.path.normcase(book_name)
    ]
    _save_book_order(folder_path, names)


def _append_book_name_to_order(folder_path: str, book_name: str):
    names = _ordered_book_names(folder_path)
    if _match_book_name(names, book_name):
        return
    names.append(book_name)
    _save_book_order(folder_path, names)


def _update_funcs_book_id(old_name: str, new_name: str):
    """重命名笔记本后，同步功能索引里保存的 bookId。"""
    try:
        funcs_root = get_functions_path()
        funcs_root_str = str(funcs_root or "").strip()
        if not funcs_root_str:
            return
        if funcs_root_str.lower().endswith(".json"):
            funcs_index_path = funcs_root_str
        else:
            funcs_index_path = os.path.join(funcs_root_str, "funcs.json")
        data = _read_json_file(funcs_index_path)
        if not isinstance(data, list):
            return
        changed = False
        old_key = os.path.normcase(old_name)
        for item in data:
            if not isinstance(item, dict):
                continue
            book_id = clean_book_name(item.get("bookId"))
            if book_id and os.path.normcase(book_id) == old_key:
                item["bookId"] = new_name
                changed = True
        if changed:
            _write_json_file(funcs_index_path, data)
    except Exception:
        pass


# 工作区里已经存在的默认书籍名；没有则返回空字符串
def find_existing_book_name(folder_path: str) -> str:
    folder_path = os.path.normpath(folder_path or "")
    meta_name = _read_workspace_book(folder_path)
    if meta_name:
        return meta_name
    names = _ordered_book_names(folder_path)
    if not names:
        return ""
    config_name = clean_book_name(get_common_config().get("currentOpeningBook"))
    matched = _match_book_name(names, config_name)
    if matched:
        return matched
    legacy = _match_book_name(names, "moon")
    if legacy:
        return legacy
    if len(names) == 1:
        return names[0]
    return names[0]


def resolve_book_name(folder_path: str, book_name: Optional[str] = None) -> str:
    # 调用方显式传入（包括空字符串）时，按用户输入决定，空则用 myBook
    if book_name is not None:
        return normalize_book_name(book_name)
    existing = find_existing_book_name(folder_path)
    if existing:
        return existing
    return DEFAULT_BOOK_NAME


def _ensure_book_files(folder_path: str, book_name: str):
    book_dir = os.path.normpath(os.path.join(folder_path, "books", book_name))
    os.makedirs(os.path.join(book_dir, "fatFiles"), exist_ok=True)
    os.makedirs(os.path.join(book_dir, "imgs"), exist_ok=True)
    files_json = os.path.join(book_dir, "files.json")
    if not os.path.exists(files_json):
        _write_json_file(files_json, [])
    imgs_json = os.path.join(book_dir, "imgs.json")
    if not os.path.exists(imgs_json):
        _write_json_file(imgs_json, [])
    _write_workspace_book(folder_path, book_name)


# 确保工作区基础子目录结构存在（空文件夹作为新工作区时自动初始化）
def ensure_workspace_folders(folder_path):
    for sub in WORKSPACE_SUB_FOLDERS:
        os.makedirs(os.path.join(folder_path, *sub.split("/")), exist_ok=True)


# 确保当前工作区有一本默认书籍（已有书籍保持原名，没有则用配置或 myBook）
def ensure_current_book():
    folder_path = get_last_closed_folder()
    ensure_workspace_folders(folder_path)
    existing = find_existing_book_name(folder_path)
    book_name = existing or normalize_book_name(get_common_config().get("currentOpeningBook"))
    _ensure_book_files(folder_path, book_name)
    config = get_common_config()
    if config.get("currentOpeningBook") != book_name:
        config["currentOpeningBook"] = book_name
        _save_common_config(config)
    return book_name


# 切换工作区：更新当前工作区并维护最近打开列表（去重、置顶、限量）
# book_name 为 None 时沿用该工作区已有书籍；传入字符串（含空字符串）时按用户指定创建
def set_last_closed_folder(folder_path, book_name: Optional[str] = None):
    folder_path = os.path.normpath(folder_path)
    resolved_book = resolve_book_name(folder_path, book_name)
    config = get_common_config()
    old_key = os.path.normcase(os.path.normpath(config.get("lastClosedFolder") or ""))
    new_key = os.path.normcase(folder_path)
    config["lastClosedFolder"] = folder_path
    config["currentOpeningBook"] = resolved_book
    if old_key != new_key:
        recents = config.get("recentOpenedFolders") or []
        recents = [f for f in recents if os.path.normcase(os.path.normpath(str(f))) != new_key]
        recents.insert(0, folder_path)
        config["recentOpenedFolders"] = recents[:MAX_RECENT_OPENED_FOLDERS]
    _save_common_config(config)
    ensure_workspace_folders(folder_path)
    _ensure_book_files(folder_path, resolved_book)
    return folder_path

# 获取最近打开的工作区列表
def get_recent_opened_folders():
    config = get_common_config()
    recents = config.get("recentOpenedFolders")
    if recents is None:
        recents = default_config["recentOpenedFolders"]
    return [str(f) for f in recents]

# 从最近打开列表中移除指定工作区
def remove_recent_opened_folder(folder_path):
    target_key = os.path.normcase(os.path.normpath(folder_path))
    config = get_common_config()
    recents = config.get("recentOpenedFolders") or []
    config["recentOpenedFolders"] = [
        f for f in recents if os.path.normcase(os.path.normpath(str(f))) != target_key
    ]
    _save_common_config(config)

# 获取当前书籍path
def get_current_opening_book():
    current_folder = get_last_closed_folder()
    book_name = find_existing_book_name(current_folder)
    if not book_name:
        book_name = normalize_book_name(get_common_config().get("currentOpeningBook"))
    return os.path.normpath(os.path.join(current_folder, "books", book_name))


def _book_session_path(folder_path: str, book_name: str) -> str:
    return os.path.normpath(os.path.join(folder_path, "books", book_name, "session.json"))


def _string_list(value):
    if not isinstance(value, list):
        return []
    result = []
    for item in value:
        if item is None:
            continue
        text = str(item).strip()
        if text:
            result.append(text)
    return result


def _empty_book_session():
    return {
        "splitPanels": [],
        "activePanelId": "",
        "catalogsConf": {
            "activeCatalog": "",
            "expandedCatalogs": [],
            "filesDirectoryExpandedKeys": ["files"],
        },
    }


def _sanitize_book_session(session, default_expanded: bool = False):
    raw = session if isinstance(session, dict) else {}
    panels = raw.get("splitPanels")
    if not isinstance(panels, list):
        panels = []
    panels = [item for item in panels if isinstance(item, dict)]
    active_panel_id = raw.get("activePanelId") or ""
    if not isinstance(active_panel_id, str):
        active_panel_id = str(active_panel_id)
    conf = raw.get("catalogsConf")
    if not isinstance(conf, dict):
        conf = {}
    expanded_keys = _string_list(conf.get("filesDirectoryExpandedKeys"))
    if not expanded_keys and default_expanded:
        expanded_keys = ["files"]
    return {
        "splitPanels": panels,
        "activePanelId": active_panel_id,
        "catalogsConf": {
            "activeCatalog": str(conf.get("activeCatalog") or ""),
            "expandedCatalogs": _string_list(conf.get("expandedCatalogs")),
            "filesDirectoryExpandedKeys": expanded_keys,
        },
    }


def _read_book_session(folder_path: str, book_name: str):
    data = _read_json_file(_book_session_path(folder_path, book_name))
    if not isinstance(data, dict):
        return _empty_book_session()
    return _sanitize_book_session(data, default_expanded=False)


def _save_book_session(folder_path: str, book_name: str, session):
    book_dir = os.path.normpath(os.path.join(folder_path, "books", book_name))
    if not book_name or not os.path.isdir(book_dir):
        return
    _write_json_file(
        _book_session_path(folder_path, book_name),
        _sanitize_book_session(session, default_expanded=False),
    )


def _set_current_book_name(folder_path: str, book_name: str):
    _write_workspace_book(folder_path, book_name)
    config = get_common_config()
    if config.get("currentOpeningBook") != book_name:
        config["currentOpeningBook"] = book_name
        _save_common_config(config)


# 当前工作区里的笔记本列表，以及正在打开的那一本
def list_workspace_books():
    folder_path = get_last_closed_folder()
    names = _ordered_book_names(folder_path)
    current = _match_book_name(names, find_existing_book_name(folder_path))
    if not current and names:
        current = names[0]
    return {"current": current or "", "books": names}


# 切换当前笔记本，并把离开前的页面布局记在原来的书里
def switch_opening_book(name: str, session=None):
    folder_path = get_last_closed_folder()
    target = clean_book_name(name)
    if not target:
        return None, "invalid"
    names = _ordered_book_names(folder_path)
    matched = _match_book_name(names, target)
    if not matched:
        return None, "not_found"
    current = _match_book_name(names, find_existing_book_name(folder_path))
    if current and os.path.normcase(current) == os.path.normcase(matched):
        listed = list_workspace_books()
        listed["session"] = _read_book_session(folder_path, matched)
        return listed, ""
    if isinstance(session, dict) and current:
        _save_book_session(folder_path, current, session)
    _set_current_book_name(folder_path, matched)
    listed = list_workspace_books()
    listed["session"] = _read_book_session(folder_path, matched)
    return listed, ""


# 在当前工作区新建笔记本，并切换过去
def create_opening_book(name: str, session=None):
    folder_path = get_last_closed_folder()
    target = clean_book_name(name)
    if not target:
        return None, "invalid"
    names = _ordered_book_names(folder_path)
    if _match_book_name(names, target):
        return None, "exists"
    current = _match_book_name(names, find_existing_book_name(folder_path))
    if isinstance(session, dict) and current:
        _save_book_session(folder_path, current, session)
    ensure_workspace_folders(folder_path)
    _ensure_book_files(folder_path, target)
    _append_book_name_to_order(folder_path, target)
    _set_current_book_name(folder_path, target)
    listed = list_workspace_books()
    listed["session"] = _empty_book_session()
    return listed, ""


# 重命名笔记本（文件夹名即书名）
def rename_opening_book(old_name: str, new_name: str):
    folder_path = get_last_closed_folder()
    source = clean_book_name(old_name)
    target = clean_book_name(new_name)
    if not source or not target:
        return None, "invalid"
    names = _list_book_dir_names(folder_path)
    matched = _match_book_name(names, source)
    if not matched:
        return None, "not_found"
    if os.path.normcase(matched) == os.path.normcase(target):
        return list_workspace_books(), ""
    if _match_book_name(names, target):
        return None, "exists"
    current = _match_book_name(names, find_existing_book_name(folder_path))
    # 先更新排序记录，再改文件夹名，避免 rename 后旧名从目录消失导致顺序错乱
    _replace_book_name_in_order(folder_path, matched, target)
    old_dir = os.path.normpath(os.path.join(folder_path, "books", matched))
    new_dir = os.path.normpath(os.path.join(folder_path, "books", target))
    try:
        os.rename(old_dir, new_dir)
    except Exception:
        # 回滚排序记录中的名称
        _replace_book_name_in_order(folder_path, target, matched)
        return None, "rename_failed"
    if current and os.path.normcase(current) == os.path.normcase(matched):
        _set_current_book_name(folder_path, target)
    else:
        if os.path.normcase(_read_workspace_book(folder_path) or "") == os.path.normcase(matched):
            _write_workspace_book(folder_path, target)
        config = get_common_config()
        if os.path.normcase(clean_book_name(config.get("currentOpeningBook")) or "") == os.path.normcase(matched):
            config["currentOpeningBook"] = target
            _save_common_config(config)
    _update_funcs_book_id(matched, target)
    return list_workspace_books(), ""


# 删除笔记本。至少保留一本；删当前书时自动切到下一本。
def delete_opening_book(name: str, session=None):
    folder_path = get_last_closed_folder()
    target = clean_book_name(name)
    if not target:
        return None, "invalid"
    names = _ordered_book_names(folder_path)
    matched = _match_book_name(names, target)
    if not matched:
        return None, "not_found"
    if len(names) <= 1:
        return None, "last_book"
    current = _match_book_name(names, find_existing_book_name(folder_path))
    deleting_current = bool(
        current and os.path.normcase(current) == os.path.normcase(matched)
    )
    next_book = ""
    if deleting_current:
        for item in names:
            if os.path.normcase(item) != os.path.normcase(matched):
                next_book = item
                break
        if isinstance(session, dict) and current:
            _save_book_session(folder_path, current, session)
        if next_book:
            _set_current_book_name(folder_path, next_book)
    book_dir = os.path.normpath(os.path.join(folder_path, "books", matched))
    try:
        shutil.rmtree(book_dir)
    except Exception:
        return None, "delete_failed"
    _remove_book_name_from_order(folder_path, matched)
    listed = list_workspace_books()
    if deleting_current and next_book:
        listed["session"] = _read_book_session(folder_path, next_book)
        listed["switched"] = True
    else:
        listed["switched"] = False
    return listed, ""


# 保存笔记本排序
def reorder_workspace_books(names):
    folder_path = get_last_closed_folder()
    existing = _list_book_dir_names(folder_path)
    if not existing:
        return list_workspace_books(), ""
    existing_map = {os.path.normcase(n): n for n in existing}
    ordered = []
    seen = set()
    for item in names or []:
        key = os.path.normcase(clean_book_name(item) or "")
        if key and key in existing_map and key not in seen:
            ordered.append(existing_map[key])
            seen.add(key)
    for name in sorted(existing, key=lambda item: os.path.normcase(item)):
        key = os.path.normcase(name)
        if key not in seen:
            ordered.append(name)
            seen.add(key)
    _save_book_order(folder_path, ordered)
    return list_workspace_books(), ""

# 获取书籍信息path
def get_catalogs_conf_path():
    config = get_common_config()
    current_folder = get_last_closed_folder()
    catalogs_conf_name = config.get("catalogs_conf") or default_config["catalogs_conf"]
    return os.path.normpath(os.path.join(current_folder, "confs", catalogs_conf_name))

# 获取数据库信息path
def get_dbs_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "dbs"))

# 获取工作流信息path
def get_flows_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "flows", "flows.json"))

# 获取ai配置信息
def get_ai_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "ai.json"))

def get_system_data_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "systemData.json"))

def get_validate_rules_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "validateRules.json"))

def get_icons_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "icons.json"))

def get_add_bar_layouts_conf_path():
    # 组件添加栏配置项 - By AICode
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "addBarLayouts.json"))

# 获取隐藏的ActivityBar菜单项
def get_hidden_activity_bar_menus():
    config = get_common_config()
    return config.get("hiddenActivityBarMenus") or default_config["hiddenActivityBarMenus"]

# 设置隐藏的ActivityBar菜单项
def set_hidden_activity_bar_menus(hidden_menus):
    config = get_common_config()
    config["hiddenActivityBarMenus"] = hidden_menus
    _save_common_config(config)

# 获取ActivityBar菜单项排序
def get_activity_bar_menu_order():
    config = get_common_config()
    return config.get("activityBarMenuOrder") or default_config["activityBarMenuOrder"]

# 设置ActivityBar菜单项排序
def set_activity_bar_menu_order(menu_order):
    config = get_common_config()
    config["activityBarMenuOrder"] = menu_order
    _save_common_config(config)

def get_bespoke_plugins_conf_path():
    """Per-plugin runtime config path under workspace confs/.

    Prefer ``bespokePluginConfig.json``. Some environments block writes to the
    legacy filename ``bespokePlugins.json`` (Errno 13) while other conf files
    in the same directory remain writable; migrate legacy content when present.
    """
    confs_dir = os.path.normpath(os.path.join(get_last_closed_folder(), "confs"))
    new_path = os.path.normpath(os.path.join(confs_dir, "bespokePluginConfig.json"))
    legacy_path = os.path.normpath(os.path.join(confs_dir, "bespokePlugins.json"))
    if os.path.isfile(new_path):
        return new_path
    if os.path.isfile(legacy_path):
        try:
            # Best-effort one-time migrate off the legacy filename. - AgentCode
            os.replace(legacy_path, new_path)
            return new_path
        except Exception:
            try:
                shutil.copy2(legacy_path, new_path)
                return new_path
            except Exception:
                # Fall back to legacy path if migrate fails (read may still work). - AgentCode
                return legacy_path
    return new_path

def get_assets_conf_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "confs", "assets.json"))

# 知识库向量数据库默认存储位置文件夹
def get_kb_dbs_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "kbs"))

# 记忆存储路径
def get_memories_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "memories"))

# skills路径
def get_skills_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "skills"))

# mcp tools路径
def get_mcp_tools_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "mcp","tools"))

# mcp servers路径
def get_mcp_servers_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "mcp","servers"))


# 功能funcs路径
def get_functions_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "funcs"))

# 插件apps路径
def get_plugins_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "apps"))

# 高级插件源码路径（用户工作区下的开发工程目录）
def get_bespoke_plugins_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "bespokePlugins"))

# 工作流路径
def get_flows_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "flows"))


# Environment variable cache
_env_cache = None

def _load_env():
    global _env_cache
    if _env_cache is not None:
        return _env_cache
    
    _env_cache = {}
    try:
        # 定位到项目根目录下的.env文件
        # 当前文件在 src/services/configService/configService.py
        # 需要向上3级找到根目录
        current_dir = os.path.dirname(os.path.abspath(__file__))
        env_path = os.path.abspath(os.path.join(current_dir, "../../../.env"))
        
        if os.path.exists(env_path):
            with open(env_path, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith('#'):
                        continue
                    if '=' in line:
                        key, value = line.split('=', 1)
                        _env_cache[key.strip()] = value.strip()
    except Exception as e:
        print(f"Error reading .env file: {e}")
    return _env_cache

def get_env(key, default=None):
    # 1. Try os.getenv
    val = os.getenv(key)
    if val is not None:
        return val
    
    # 2. Try .env file
    env_dict = _load_env()
    return env_dict.get(key, default)

def is_dev():
    return get_env("PY_MODE") == "dev"

# 获取服务器url
def get_server_url():
    mode = get_env('PY_MODE')
    dev_url = get_env('SERVER_DEV_URL')
    pro_url = get_env('SERVER_PRO_URL')

    if mode == 'dev':
        return dev_url or "http://localhost:8080"
    else:
        return pro_url or "https://api.fat-notes.com"


def _read_package_info() -> dict:
    current_dir = os.path.dirname(os.path.abspath(__file__))
    package_path = os.path.abspath(os.path.join(current_dir, "../../../package.json"))
    try:
        if os.path.exists(package_path):
            with open(package_path, "r", encoding="utf-8") as handle:
                data = json.load(handle)
            if isinstance(data, dict):
                return data
    except Exception as exc:
        print(f"读取 package.json 失败: {exc}")
    return {}


def _package_version(package_info: dict) -> str:
    version = str(package_info.get("version") or "").strip()
    return version or "0.1.0"


def _installed_app_version() -> str:
    """安装包版本写在 dist/static/web/version.json。开发环境没有这份文件。"""
    try:
        from services.fileService.fileService import read_json_to_dict, web_path

        version = read_json_to_dict(web_path("version.json"))
        return str(version.get("version") or "").strip()
    except Exception as exc:
        if os.getenv("PY_MODE") != "dev":
            print(f"读取安装包版本失败: {exc}")
        return ""


def get_app_version() -> str:
    # 打包后 package.json 不在安装目录里，只能读 pack_version.py 写入的 version.json。
    # 开发环境没有这份文件，再回退到仓库根目录的 package.json。
    installed = _installed_app_version()
    if installed:
        return installed
    return _package_version(_read_package_info())


# 关于窗口与 AGPL 源码获取入口。仓库公开后应保持可访问。
SOURCE_REPO_URL = "https://github.com/LazyChun/fat-notes"
AGPL_LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html"
APP_LICENSE_ID = "AGPL-3.0-or-later"
APP_COPYRIGHT_HOLDER = "lazychun"


def get_about_info() -> dict:
    """关于弹窗所需的应用元信息。"""
    package_info = _read_package_info()
    app_version = get_app_version()
    return {
        "name": str(package_info.get("name") or "fat-notes").strip() or "fat-notes",
        "productName": str(package_info.get("productName") or "FatNotes").strip()
        or "FatNotes",
        "appVersion": app_version,
        "version": app_version,
        "serverVersion": app_version,
        "description": str(package_info.get("description") or "").strip(),
        "license": APP_LICENSE_ID,
        "copyrightHolder": APP_COPYRIGHT_HOLDER,
        "sourceUrl": SOURCE_REPO_URL,
        "licenseUrl": AGPL_LICENSE_URL,
    }


def get_extension_catalog_config():
    prefer = str(get_env("EXTENSION_CATALOG_PREFER") or "gitee").strip().lower()
    if prefer not in ("gitee", "github"):
        prefer = "gitee"
    return {
        "prefer": prefer,
        "github_repo": str(get_env("EXTENSION_CATALOG_GITHUB_REPO") or "LazyChun/fat-notes-extension-query").strip(),
        "gitee_repo": str(get_env("EXTENSION_CATALOG_GITEE_REPO") or "lazychun/fat-notes-extension-query").strip(),
    }

# 获取默认音频输出路径
def get_default_audios_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "audios"))


def get_default_videos_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "videos"))

def get_default_images_path():
    return os.path.normpath(os.path.join(get_last_closed_folder(), "images"))

# 获取用户配置路径
def get_user_conf_path():
    current_dir = os.path.dirname(os.path.abspath(__file__))
    # src/services/configService/ -> src/ -> plugins/user
    base_dir = os.path.abspath(os.path.join(current_dir, "../../.."))
    path = os.path.normpath(os.path.join(base_dir, "plugins", "user"))
    os.makedirs(path, exist_ok=True)
    return path

# 获取扩展件安装路径
def get_extensions_path():
    current_dir = os.path.dirname(os.path.abspath(__file__))
    # src/services/configService/ -> src/ -> plugins/user
    base_dir = os.path.abspath(os.path.join(current_dir, "../../.."))
    path = os.path.normpath(os.path.join(base_dir, "extensions"))
    os.makedirs(path, exist_ok=True)
    return path

# 获取扩展插件安装路径
def get_extension_apps_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "apps"))

# 获取高级插件安装路径
def get_extension_bespoke_plugins_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "bespokePlugins"))

# 获取扩展技能安装路径
def get_extension_skills_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "skills"))

# 获取扩展MCP Tools安装路径
def get_extension_mcp_tools_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "mcp", "tools"))

# 获取扩展MCP Servers安装路径
def get_extension_mcp_servers_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "mcp", "servers"))

# 获取扩展功能安装路径
def get_extension_functions_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "funcs"))

# 获取扩展工作流安装路径
def get_extension_workflows_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "flows"))

# 获取插件集合路径
def get_extension_collections_path():
    path = os.path.normpath(os.path.join(get_extensions_path(), "collections"))
    os.makedirs(path, exist_ok=True)
    return path

# 获取扩展插件安装路径
def get_extension_themes_path():
    return os.path.normpath(os.path.join(get_extensions_path(), "themes"))



# 获取查询数据路径
def get_queries_path():
    path = os.path.normpath(os.path.join(get_extensions_path(), "queries"))
    os.makedirs(path, exist_ok=True)
    return path
    
# 获取缓存路径
def get_cache_path(cacheKey:str):
    current_dir = os.path.dirname(os.path.abspath(__file__))
    # src/services/configService/ -> src/ -> plugins/user
    base_dir = os.path.abspath(os.path.join(current_dir, "../../.."))
    path = os.path.normpath(os.path.join(base_dir, "cache", cacheKey))
    os.makedirs(path, exist_ok=True)
    return path

# 获取Ai文档路径
def get_ai_docs_path(path:Union[list[str]] = None):
    current_dir = os.path.dirname(os.path.abspath(__file__))
    # src/services/configService/ -> src/ -> plugins/user
    base_dir = os.path.abspath(os.path.join(current_dir, "../../../"))

    if path:
        path = os.path.normpath(os.path.join(base_dir, "fatAi", *path))
    else:
        path = os.path.normpath(os.path.join(base_dir, "fatAi"))
    os.makedirs(path, exist_ok=True)
    return path
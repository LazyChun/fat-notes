import os
import json
import shutil
import uuid
from typing import Union
config_folder_path = "C:/Program Files/FatNotes"
# config绝对路径
config_absolute_path = config_folder_path +"/config.json"

# 后端服务默认端口
DEFAULT_SERVER_PORT = 8022
# UI服务器默认端口
DEFAULT_UI_SERVER_PORT = 8888

# 默认工作区目录（用户主目录下的 FatNotes 文件夹，不再写死绝对路径）
DEFAULT_WORKSPACE_FOLDER = os.path.join(os.path.expanduser("~"), "FatNotes")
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
    # 版本路径
    "versionUrl":"https://fatnotes.oss-cn-shanghai.aliyuncs.com/version/version.json",
    # 最新zip路径
    "lastAppZipUrl":"https://fatnotes.oss-cn-shanghai.aliyuncs.com/lastAppZip/FatNotes",
    # 当前打开的工作区文件夹
    "lastClosedFolder": DEFAULT_WORKSPACE_FOLDER,
    # 最近打开过的文件夹
    "recentOpenedFolders":[],
    # 当前书籍path
    "currentOpeningBook":'moon',
    # 当前数据目录状态配置
    "catalogs_conf":"filesCatalogs",
    # Git settings
    "git": {
        "auto_commit": True,
        "commit_on_close": False,
        "commit_interval": 60
    },
    # 隐藏的ActivityBar菜单项
    "hiddenActivityBarMenus": [],
    # ActivityBar菜单项排序
    "activityBarMenuOrder": []
}

# 程序配置管理
common_config = dict()

def writeDefaultConfig():
  with open(config_absolute_path,'w') as wf:
         wf.write(json.dumps(default_config))
         

# 获取通用配置
def get_common_config():
    global common_config
    if not common_config:
        try:
           with open(config_absolute_path,'r') as f:
               common_config = json.load(f)
        except FileNotFoundError:
           try:
              writeDefaultConfig()
           except FileNotFoundError:
               os.makedirs(config_folder_path,exist_ok=True)
               writeDefaultConfig()
           finally:
             common_config = default_config      
          
        finally:
            return common_config
    else:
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
    with open(config_absolute_path,'w') as wf:
         wf.write(json.dumps(config))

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
    with open(config_absolute_path,'w') as wf:
         wf.write(json.dumps(config))

# 获取运行时实际的UI服务器端口（由主进程启动时通过环境变量 FAT_UI_PORT 注入，
# 端口被占用时主进程会自动切换为可用端口）
def get_runtime_ui_port():
    try:
        return int(os.environ.get('FAT_UI_PORT') or DEFAULT_UI_SERVER_PORT)
    except (TypeError, ValueError):
        return DEFAULT_UI_SERVER_PORT

# 获取远程版本url
def get_remote_version_url():
    config = get_common_config()
    version_url = config.get("versionUrl") or default_config["versionUrl"]
    return version_url+f'?refresh={uuid.uuid4().__str__()}' 

# 获取远程升级包路径
def get_remote_last_app_zip_url(lastAppVersion:str):
    config = get_common_config()
    zip_url = config.get("lastAppZipUrl") or default_config["lastAppZipUrl"]
    return zip_url + lastAppVersion +'.zip'        
#get_common_config()

# 获取上次关闭的文件路径
def get_last_closed_folder():
    config = get_common_config()
    fold_url = config.get("lastClosedFolder") or default_config["lastClosedFolder"]
    return os.path.normpath(fold_url)

# 确保工作区基础子目录结构存在（空文件夹作为新工作区时自动初始化）
def ensure_workspace_folders(folder_path):
    for sub in WORKSPACE_SUB_FOLDERS:
        os.makedirs(os.path.join(folder_path, *sub.split("/")), exist_ok=True)

# 切换工作区：更新当前工作区并维护最近打开列表（去重、置顶、限量）
def set_last_closed_folder(folder_path):
    folder_path = os.path.normpath(folder_path)
    config = get_common_config()
    old_key = os.path.normcase(os.path.normpath(config.get("lastClosedFolder") or ""))
    new_key = os.path.normcase(folder_path)
    config["lastClosedFolder"] = folder_path
    if old_key != new_key:
        recents = config.get("recentOpenedFolders") or []
        recents = [f for f in recents if os.path.normcase(os.path.normpath(str(f))) != new_key]
        recents.insert(0, folder_path)
        config["recentOpenedFolders"] = recents[:MAX_RECENT_OPENED_FOLDERS]
    with open(config_absolute_path,'w') as wf:
         wf.write(json.dumps(config, indent=2))
    ensure_workspace_folders(folder_path)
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
    with open(config_absolute_path,'w') as wf:
         wf.write(json.dumps(config, indent=2))

# 获取当前书籍path
def get_current_opening_book():
    config = get_common_config()
    current_folder = get_last_closed_folder()
    book_name = config.get("currentOpeningBook") or default_config["currentOpeningBook"]
    return os.path.normpath(os.path.join(current_folder, "books", book_name))

# 获取书籍信息path
def get_catalogs_conf_path():
    config = get_common_config()
    current_folder = get_last_closed_folder()
    catalogs_conf_name = config.get("catalogs_conf") or default_config["catalogs_conf"]
    return os.path.normpath(os.path.join(current_folder, "confs", catalogs_conf_name))

# 获取Git配置
def get_git_config():
    config = get_common_config()
    return config.get("git") or default_config["git"]

# 设置Git配置
def set_git_config(git_config):
    config = get_common_config()
    config["git"] = git_config
    with open(config_absolute_path, 'w') as wf:
        wf.write(json.dumps(config, indent=2))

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

# 获取隐藏的ActivityBar菜单项
def get_hidden_activity_bar_menus():
    config = get_common_config()
    return config.get("hiddenActivityBarMenus") or default_config["hiddenActivityBarMenus"]

# 设置隐藏的ActivityBar菜单项
def set_hidden_activity_bar_menus(hidden_menus):
    config = get_common_config()
    config["hiddenActivityBarMenus"] = hidden_menus
    with open(config_absolute_path, 'w') as wf:
        wf.write(json.dumps(config, indent=2))

# 获取ActivityBar菜单项排序
def get_activity_bar_menu_order():
    config = get_common_config()
    return config.get("activityBarMenuOrder") or default_config["activityBarMenuOrder"]

# 设置ActivityBar菜单项排序
def set_activity_bar_menu_order(menu_order):
    config = get_common_config()
    config["activityBarMenuOrder"] = menu_order
    with open(config_absolute_path, 'w') as wf:
        wf.write(json.dumps(config, indent=2))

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
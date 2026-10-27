import asyncio
import os
import re
import shutil
import tempfile
import uuid
import zipfile
from typing import Any, Dict, List, Optional
from urllib.parse import unquote, urlparse

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field
from . import collectionService, extensionInstallService
from d_types import ExtensionInput, Resp
from services import configService, fileService
from utils import fTime
from utils.extensionCatalog.buildExport import BuildExportError, export_build_package
from utils.extensionCatalog.localImport import (
    LocalImportError,
    import_local_zip,
    remove_local_import,
)
from utils.extensionCatalog.exportDirStore import (
    EXTENSION_TYPES,
    export_if_configured,
    get_export_dir,
    set_export_dir,
)
from locales import t as i18n_t
from utils import agentHooks

extensionApp = APIRouter()


def _plugins_root_dir() -> str:
    return configService.get_plugins_path()


def _apps_index_path() -> str:
    return os.path.normpath(os.path.join(_plugins_root_dir(), "apps.json"))


def _skills_root_dir() -> str:
    return configService.get_skills_path()


def _skills_index_path() -> str:
    return os.path.normpath(os.path.join(_skills_root_dir(), "skills.json"))


def _mcp_tools_root_dir() -> str:
    return configService.get_mcp_tools_path()


def _mcp_tools_index_path() -> str:
    return os.path.normpath(os.path.join(_mcp_tools_root_dir(), "tools.json"))


def _mcp_servers_root_dir() -> str:
    return configService.get_mcp_servers_path()


def _mcp_servers_index_path() -> str:
    return os.path.normpath(os.path.join(_mcp_servers_root_dir(), "servers.json"))

def _functions_root_dir() -> str:
    return configService.get_functions_path()


def _functions_index_path() -> str:
    return os.path.normpath(os.path.join(_functions_root_dir(), "funcs.json"))

def _work_flows_root_dir() -> str:
    return configService.get_flows_path()

def _work_flows_index_path() -> str:
    return os.path.normpath(os.path.join(_work_flows_root_dir(), "flows.json"))

def _read_apps_index(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _read_skills_index(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _read_mcp_tools_index(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _read_mcp_servers_index(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _plugin_dir(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_plugins_root_dir(), plugin_id))

def _plugin_detail_path(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_plugin_dir(plugin_id), "app.json"))


def _skill_dir(skill_id: str) -> str:
    return os.path.normpath(os.path.join(_skills_root_dir(), skill_id))


def _mcp_tool_dir(tool_id: str) -> str:
    return os.path.normpath(os.path.join(_mcp_tools_root_dir(), tool_id))


def _write_apps_index(path: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, items)


def _write_skills_index(path: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, items)


def _write_mcp_tools_index(path: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, items)


def _write_mcp_servers_index(path: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, items)


def _ensure_mcp_servers_index(path: str) -> None:
    if os.path.exists(path):
        return
    _write_mcp_servers_index(path, [])


def _new_board_template(now: str) -> Dict[str, Any]:
    return {
        "id": "main",
        "parentId": None,
        "name": "main",
        "type": "dashboard",
        "version": "0.01",
        "blocks": [],
        "createTime": now,
        "lastUpdatedTime": now,
    }


def _safe_text(v: Optional[str]) -> str:
    return str(v or "").strip()


def _skill_name_from_zip_filename(filename: Optional[str]) -> str:
    raw = _safe_text(filename)
    if not raw:
        return ""
    base_name = os.path.basename(raw)
    if base_name.lower().endswith(".zip"):
        return base_name[:-4]
    return base_name


def _ensure_default_skill_md(skill_path: str) -> None:
    default_md_path = os.path.normpath(os.path.join(skill_path, "SKLL.md"))
    if not os.path.exists(default_md_path):
        with open(default_md_path, "w", encoding="utf-8") as wf:
            wf.write("")


def _ensure_default_mcp_tool_py(tool_path: str) -> None:
    default_py_path = os.path.normpath(os.path.join(tool_path, "main.py"))
    if os.path.exists(default_py_path):
        return
    with open(default_py_path, "w", encoding="utf-8") as wf:
        wf.write(
            "def run(params: dict):\n"
            "    return {\"ok\": True, \"params\": params}\n"
            "\n"
            "@mcp_tool\n"
            "def hello(name: str = \"world\"):\n"
            "    return {\"message\": f\"hello {name}\"}\n"
        )


def _extract_zip_to_dir(zip_path: str, target_dir: str) -> None:
    with zipfile.ZipFile(zip_path, "r") as zip_ref:
        zip_ref.extractall(target_dir)


def _build_download_filename_from_url(url: str) -> str:
    parsed = urlparse(url)
    path_name = os.path.basename(unquote(parsed.path or ""))
    return _safe_text(path_name)


def _is_path_inside(parent_path: str, candidate_path: str) -> bool:
    parent = os.path.abspath(parent_path)
    candidate = os.path.abspath(candidate_path)
    try:
        return os.path.commonpath([parent, candidate]) == parent
    except Exception:
        return False



class CreatePluginInput(BaseModel):
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None


class UpdatePluginInput(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None


class DeletePluginInput(BaseModel):
    id: str


class UpdateSkillInput(BaseModel):
    id: str
    name: str
    description: Optional[str] = None


class DeleteSkillInput(BaseModel):
    id: str


class CreateMcpServerInput(BaseModel):
    name: str
    description: Optional[str] = None
    githubUrl: Optional[str] = None


class UpdateMcpServerInput(BaseModel):
    id: str
    name: Optional[str] = None
    description: Optional[str] = None
    command: str
    transportType: str
    args: List[str] = Field(default_factory=list)
    githubUrl: Optional[str] = None


class BuildPluginInput(BaseModel):
    pluginId: str

class TogglePluginActiveInput(BaseModel):
    pluginId: str
    active: bool


class BuildSkillInput(BaseModel):
    skillId: str

class ToggleSkillActiveInput(BaseModel):
    skillId: str
    active: bool

class BuildMcpToolInput(BaseModel):
    toolId: str

class ToggleMcpToolActiveInput(BaseModel):
    toolId: str
    active: bool

class BuildMcpServerInput(BaseModel):
    serverId: str


class UpdateExportDirInput(BaseModel):
    extensionType: str
    extensionId: str
    exportDir: Optional[str] = ""


def _export_built_package(**kwargs: Any) -> Dict[str, Any]:
    try:
        return export_if_configured(**kwargs)
    except BuildExportError as exc:
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.failed_to_export_build_result", detail=str(exc)),
        )

class ToggleMcpServerActiveInput(BaseModel):
    serverId: str
    active: bool

@extensionApp.get("/listSkills")
async def list_skills():
    index_path = _skills_index_path()
    items = _read_skills_index(index_path)
    items.sort(
        key=lambda x: str(x.get("lastUpdatedTime") or x.get("createTime") or ""),
        reverse=True,
    )
    return Resp.ok(items)


@extensionApp.get("/listMcpTools")
async def list_mcp_tools():
    index_path = _mcp_tools_index_path()
    items = _read_mcp_tools_index(index_path)
    items.sort(
        key=lambda x: str(x.get("lastUpdatedTime") or x.get("createTime") or ""),
        reverse=True,
    )
    return Resp.ok(items)


@extensionApp.get("/listActiveApps")
async def list_active_apps():
    """Load active apps with their full dashboard configs."""
    apps_json_path = os.path.normpath(
        os.path.join(configService.get_extension_apps_path(), "apps.json")
    )
    try:
        apps_data = fileService.read_json_to_dict(apps_json_path, True)
        if not isinstance(apps_data, list):
            apps_data = []
    except Exception:
        apps_data = []

    active_apps = [app for app in apps_data if isinstance(app, dict) and app.get("active") is True]
    results = []
    for app in active_apps:
        app_id = _safe_text(str(app.get("id") or ""))
        if not app_id:
            continue
        local_dir = os.path.normpath(
            os.path.join(configService.get_extension_apps_path(), "local", app_id)
        )
        # Read built app.json for full metadata
        app_json_path = os.path.normpath(os.path.join(local_dir, "app.json"))
        try:
            app_detail = fileService.read_json_to_dict(app_json_path, True)
            if not isinstance(app_detail, dict):
                app_detail = {}
        except Exception:
            app_detail = {}

        # Read entry dashboard file (e.g. files/main.json)
        entry = _safe_text(app_detail.get("entry") or "files/main.json")
        entry_path = os.path.normpath(os.path.join(local_dir, entry))
        try:
            dashboard = fileService.read_json_to_dict(entry_path, True)
            if not isinstance(dashboard, dict):
                dashboard = {}
        except Exception:
            dashboard = {}

        results.append({
            "id": app_id,
            "name": app_detail.get("name") or app.get("name") or "",
            "description": app_detail.get("description") or app.get("description") or "",
            "icon": app_detail.get("icon") or app.get("icon"),
            "version": app_detail.get("version") or "",
            "active": True,
            "dashboard": dashboard,
        })
    return Resp.ok(results)


@extensionApp.get("/getActiveApp/{plugin_id}")
async def get_active_app(plugin_id: str):
    """Get a single active app with its full dashboard config."""
    pid = _safe_text(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.app_id_cannot_be_empty"))

    apps_json_path = os.path.normpath(
        os.path.join(configService.get_extension_apps_path(), "apps.json")
    )
    try:
        apps_data = fileService.read_json_to_dict(apps_json_path, True)
        if not isinstance(apps_data, list):
            apps_data = []
    except Exception:
        apps_data = []

    # Find the app
    app = next((a for a in apps_data if isinstance(a, dict) and a.get("id") == pid), None)
    if not app:
        raise HTTPException(status_code=404, detail=i18n_t("errors.application_was_not_found"))

    local_dir = os.path.normpath(
        os.path.join(configService.get_extension_apps_path(), "local", pid)
    )
    # Read built app.json for full metadata
    app_json_path = os.path.normpath(os.path.join(local_dir, "app.json"))
    try:
        app_detail = fileService.read_json_to_dict(app_json_path, True)
        if not isinstance(app_detail, dict):
            app_detail = {}
    except Exception:
        app_detail = {}

    # Read entry dashboard file (e.g. files/main.json)
    entry = _safe_text(app_detail.get("entry") or "files/main.json")
    entry_path = os.path.normpath(os.path.join(local_dir, entry))
    try:
        dashboard = fileService.read_json_to_dict(entry_path, True)
        if not isinstance(dashboard, dict):
            dashboard = {}
    except Exception:
        dashboard = {}

    result = {
        "id": pid,
        "name": app_detail.get("name") or app.get("name") or "",
        "description": app_detail.get("description") or app.get("description") or "",
        "icon": app_detail.get("icon") or app.get("icon"),
        "version": app_detail.get("version") or "",
        "active": app.get("active", False),
        "dashboard": dashboard,
    }
    return Resp.ok(result)


@extensionApp.get("/listPlugins")
async def list_plugins():
    index_path = _apps_index_path()
    items = _read_apps_index(index_path)
    items.sort(
        key=lambda x: str(x.get("lastUpdatedTime") or x.get("createTime") or ""),
        reverse=True,
    )
    return Resp.ok(items)


@extensionApp.get("/listMcpServers")
async def list_mcp_servers():
    index_path = _mcp_servers_index_path()
    _ensure_mcp_servers_index(index_path)
    items = _read_mcp_servers_index(index_path)
    items.sort(
        key=lambda x: str(x.get("lastUpdatedTime") or x.get("createTime") or ""),
        reverse=True,
    )
    return Resp.ok(items)


@extensionApp.post("/createMcpServer")
async def create_mcp_server(input: CreateMcpServerInput):
    name = _safe_text(input.name)
    description = _safe_text(input.description) or None
    github_url = _safe_text(input.githubUrl) or None
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_name_cannot_be_empty"))
    if not re.fullmatch(r"[A-Za-z]+", name):
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_name_must_be_in_english"))

    now = fTime.now()
    server_id = uuid.uuid4().__str__()
    index_path = _mcp_servers_index_path()
    _ensure_mcp_servers_index(index_path)
    servers_index = _read_mcp_servers_index(index_path)
    new_item: Dict[str, Any] = {
        "id": server_id,
        "name": name,
        "description": description,
        "timeout": 60,
        "command": "uv",
        "transportType": "stdio",
        "transportTyp": "stdio",
        "args": [],
        "githubUrl": github_url,
        "createTime": now,
        "lastUpdatedTime": now,
    }
    servers_index.append(new_item)
    _write_mcp_servers_index(index_path, servers_index)
    return Resp.ok(new_item)

@extensionApp.post("/buildPlugin")
async def build_plugin(input: BuildPluginInput):
    pid = _safe_text(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.app_id_cannot_be_empty"))

    source_dir = _plugin_dir(pid)
    if not os.path.exists(source_dir):
        raise HTTPException(status_code=404, detail=i18n_t("errors.app_not_found"))

    target_dir = os.path.normpath(os.path.join(configService.get_extension_apps_path(), "local", pid))

    # Copy app.json
    source_app_json = os.path.normpath(os.path.join(source_dir, "app.json"))
    target_app_json = os.path.normpath(os.path.join(target_dir, "app.json"))

    # Copy files/ (dashboard configs)
    source_files_dir = os.path.normpath(os.path.join(source_dir, "files"))
    target_files_dir = os.path.normpath(os.path.join(target_dir, "files"))

    os.makedirs(target_dir, exist_ok=True)
    if os.path.exists(source_app_json):
        shutil.copy2(source_app_json, target_app_json)

    if os.path.exists(source_files_dir):
        if os.path.exists(target_files_dir):
            shutil.rmtree(target_files_dir)
        shutil.copytree(source_files_dir, target_files_dir)

    # Read plugin info to populate apps/app.json
    try:
        plugin_detail = fileService.read_json_to_dict(source_app_json, True)
    except Exception:
        plugin_detail = {}

    app_id = pid
    local_path = f"apps/local/{pid}"
    create_time = plugin_detail.get("createTime") or fTime.now()
    build_time = fTime.now()
    app_name = plugin_detail.get("name") or "未命名应用"
    description = plugin_detail.get("description") or ""
    tags = plugin_detail.get("tags") or []

    apps_json_path = os.path.normpath(os.path.join(configService.get_extension_apps_path(), "apps.json"))
    try:
        apps_data = fileService.read_json_to_dict(apps_json_path, True)
        if not isinstance(apps_data, list):
            apps_data = []
    except Exception:
        apps_data = []

    # Update or append
    found = False
    for app in apps_data:
        if app.get("id") == app_id:
            app["localPath"] = local_path
            app["buildTime"] = build_time
            app["name"] = app_name
            app["description"] = description
            app["tags"] = tags
            if "active" not in app:
                app["active"] = True
            found = True
            break

    if not found:
        apps_data.append({
            "id": app_id,
            "localPath": local_path,
            "createTime": create_time,
            "buildTime": build_time,
            "name": app_name,
            "description": description,
            "tags": tags,
            "active": True
        })

    try:
        fileService.write_json(apps_json_path, apps_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_app_settings"))

    export_info = _export_built_package(
        extension_type="app",
        extension_id=pid,
        name=str(app_name or ""),
        version=str(plugin_detail.get("version") or "0.0.1"),
        description=str(description or ""),
        package_dir=target_dir,
        funcs_candidates=[
            os.path.join(source_dir, "funcs.json"),
            os.path.join(target_dir, "funcs.json"),
        ],
    )
    return Resp.ok({"success": True, "active": True, "export": export_info})

@extensionApp.get("/getPluginBuildStatus/{plugin_id}")
async def get_plugin_build_status(plugin_id: str):
    pid = _safe_text(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.app_id_cannot_be_empty"))

    apps_json_path = os.path.normpath(os.path.join(configService.get_extension_apps_path(), "apps.json"))
    try:
        apps_data = fileService.read_json_to_dict(apps_json_path, True)
        if not isinstance(apps_data, list):
            apps_data = []
    except Exception:
        apps_data = []

    for app in apps_data:
        if app.get("id") == pid:
            return Resp.ok({
                "isBuilt": True,
                "active": app.get("active", False)
            })

    return Resp.ok({
        "isBuilt": False,
        "active": False
    })

@extensionApp.post("/togglePluginActive")
async def toggle_plugin_active(input: TogglePluginActiveInput):
    pid = _safe_text(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.app_id_cannot_be_empty"))

    apps_json_path = os.path.normpath(os.path.join(configService.get_extension_apps_path(), "apps.json"))
    try:
        apps_data = fileService.read_json_to_dict(apps_json_path, True)
        if not isinstance(apps_data, list):
            apps_data = []
    except Exception:
        apps_data = []

    found = False
    for app in apps_data:
        if app.get("id") == pid:
            app["active"] = input.active
            found = True
            break

    if not found:
        raise HTTPException(status_code=404, detail=i18n_t("errors.no_built_app_record_was_found"))

    try:
        fileService.write_json(apps_json_path, apps_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_update_app_status"))

    return Resp.ok({"success": True})


def _raise_local_import(exc: LocalImportError) -> None:
    status = 404 if exc.code == "not_found" else 400
    key_by_code = {
        "zip_invalid": "errors.local_plugin_zip_invalid",
        "manifest_missing": "errors.local_plugin_manifest_missing",
        "manifest_invalid": "errors.local_plugin_manifest_invalid",
        "type_invalid": "errors.local_plugin_type_invalid",
        "id_invalid": "errors.local_plugin_id_invalid",
        "not_found": "errors.local_plugin_not_found",
        "package_missing": "errors.local_plugin_package_missing",
        "store_unreadable": "errors.local_plugin_import_failed",
    }
    key = key_by_code.get(exc.code, "errors.local_plugin_import_failed")
    if exc.detail and exc.code in ("manifest_invalid", "type_invalid", "store_unreadable"):
        raise HTTPException(status_code=status, detail=i18n_t(key, detail=exc.detail or exc.code))
    raise HTTPException(status_code=status, detail=i18n_t(key))


@extensionApp.post("/importLocalPlugin")
def import_local_plugin(body: ExtensionInput.ImportLocalPluginInput):
    zip_path = _safe_text(body.zipPath)
    if not zip_path:
        raise HTTPException(status_code=400, detail=i18n_t("errors.local_plugin_zip_invalid"))
    try:
        return Resp.ok(import_local_zip(configService.get_queries_path(), zip_path))
    except LocalImportError as exc:
        _raise_local_import(exc)
    except Exception as exc:
        print(f"[import_local_plugin] 导入失败: {exc}")
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.local_plugin_import_failed", detail=str(exc)),
        )


@extensionApp.post("/removeLocalPlugin")
def remove_local_plugin(body: ExtensionInput.RemoveLocalPluginInput):
    extension_id = _safe_text(body.extensionId)
    if not extension_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.local_plugin_not_found"))
    try:
        remove_local_import(configService.get_queries_path(), extension_id)
    except LocalImportError as exc:
        _raise_local_import(exc)
    except Exception as exc:
        print(f"[remove_local_plugin] 移除失败: {exc}")
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.local_plugin_import_failed", detail=str(exc)),
        )
    return Resp.ok({"success": True, "extensionId": extension_id})


@extensionApp.post("/installExtension")
async def install_extension(input: ExtensionInput.IntallExtensionInput):
      return extensionInstallService.install_extension(input)


@extensionApp.post("/installFromRepo")
@agentHooks.refresh_resource("refresh_bespoke_plugins", "refresh_extension_catalog")
async def install_from_repo(body: ExtensionInput.InstallFromRepoInput, request: Request):
    return await asyncio.to_thread(extensionInstallService.install_from_repo, body.repoUrl)

@extensionApp.get("/listCollections")
async def list_collections():
      return collectionService.list_collections()

@extensionApp.get("/getCollection/{collection_id}")
async def get_collection(collection_id: str):
      return collectionService.get_collection(collection_id)

@extensionApp.post("/createCollection")
async def create_collection(body: collectionService.SaveCollectionInput):
      return collectionService.create_collection(body)

@extensionApp.post("/updateCollection")
async def update_collection(body: collectionService.SaveCollectionInput):
      return collectionService.update_collection(body)

@extensionApp.post("/deleteCollection")
async def delete_collection(body: collectionService.CollectionIdInput):
      return collectionService.delete_collection(body.id)

@extensionApp.get("/listCollectionCandidates")
async def list_collection_candidates(keyword: str = ""):
      return collectionService.list_collection_candidates(keyword)

@extensionApp.post("/buildCollection")
async def build_collection(body: collectionService.CollectionIdInput):
      return collectionService.build_collection(body.id)

@extensionApp.post("/installCollection")
async def install_collection(body: collectionService.CollectionIdInput):
      return collectionService.install_collection(body.id, body.source or "local")

@extensionApp.post("/uninstallCollection")
async def uninstall_collection(body: collectionService.CollectionIdInput):
      return collectionService.uninstall_collection(body.id)


@extensionApp.post("/uninstallExtension")
async def uninstall_extension(input: ExtensionInput.UninstallExtensionInput):
      return extensionInstallService.uninstall_extension(input)


@extensionApp.post("/getInstallInfo")
async def get_install_info(input: ExtensionInput.GetInstallExtensionInfoInput):
      return extensionInstallService.get_install_info(input)


@extensionApp.post("/updateExtension")
async def update_extension(input: ExtensionInput.UpdateExtensionInput):
      return extensionInstallService.update_extension(input)


@extensionApp.post("/toggleExtensionActive")
async def toggle_extension_active(input: ExtensionInput.ToggleExtensionActiveInput):
      return extensionInstallService.toggle_extension_active(input)

@extensionApp.post("/buildSkill")
async def build_skill(input: BuildSkillInput):
    sid = _safe_text(input.skillId)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_id_cannot_be_empty"))

    source_dir = _skill_dir(sid)
    if not os.path.exists(source_dir):
        raise HTTPException(status_code=404, detail=i18n_t("errors.skill_record_not_found"))

    target_dir = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "local", sid)
    )

    os.makedirs(target_dir, exist_ok=True)

    # Sync skill source files to build target
    if os.path.exists(target_dir):
        shutil.rmtree(target_dir)
    shutil.copytree(source_dir, target_dir)

    # Read skill info from skills.json index
    index_path = _skills_index_path()
    skills_index = _read_skills_index(index_path)
    skill_item = next((x for x in skills_index if _safe_text(str(x.get("id") or "")) == sid), None)

    skill_name = (skill_item.get("name") if skill_item else None) or "未命名Skill"
    description = (skill_item.get("description") if skill_item else None) or ""
    create_time = (skill_item.get("createTime") if skill_item else None) or fTime.now()
    build_time = fTime.now()

    # Update or append in extensions/skills/skills.json (built skills registry)
    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "skills.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == sid:
            item["localPath"] = f"skills/local/{sid}"
            item["buildTime"] = build_time
            item["name"] = skill_name
            item["description"] = description
            if "active" not in item:
                item["active"] = True
            found = True
            break

    if not found:
        built_data.append({
            "id": sid,
            "localPath": f"skills/local/{sid}",
            "createTime": create_time,
            "buildTime": build_time,
            "name": skill_name,
            "description": description,
            "active": True,
        })

    try:
        os.makedirs(os.path.dirname(built_index_path), exist_ok=True)
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_skill_settings"))

    skill_version = "0.0.1"
    if isinstance(skill_item, dict):
        skill_version = _safe_text(str(skill_item.get("version") or "")) or "0.0.1"
    export_info = _export_built_package(
        extension_type="skill",
        extension_id=sid,
        name=str(skill_name or ""),
        version=skill_version,
        description=str(description or ""),
        package_dir=target_dir,
        funcs_candidates=[
            os.path.join(source_dir, "funcs.json"),
            os.path.join(target_dir, "funcs.json"),
        ],
    )
    return Resp.ok({"success": True, "active": True, "export": export_info})


@extensionApp.get("/getSkillBuildStatus/{skill_id}")
async def get_skill_build_status(skill_id: str):
    sid = _safe_text(skill_id)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "skills.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    for item in built_data:
        if item.get("id") == sid:
            return Resp.ok({
                "isBuilt": True,
                "active": item.get("active", False),
            })

    return Resp.ok({
        "isBuilt": False,
        "active": False,
    })


@extensionApp.post("/toggleSkillActive")
async def toggle_skill_active(input: ToggleSkillActiveInput):
    sid = _safe_text(input.skillId)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "skills.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == sid:
            item["active"] = input.active
            found = True
            break

    if not found:
        raise HTTPException(status_code=404, detail=i18n_t("errors.no_built_skill_record_was_found"))

    try:
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_update_skill_status"))

    return Resp.ok({"success": True})


@extensionApp.post("/buildMcpTool")
async def build_mcp_tool(input: BuildMcpToolInput):
    tid = _safe_text(input.toolId)
    if not tid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_id_cannot_be_empty"))

    source_dir = _mcp_tool_dir(tid)
    if not os.path.exists(source_dir):
        raise HTTPException(status_code=404, detail=i18n_t("errors.mcp_tool_not_found"))

    target_dir = os.path.normpath(
        os.path.join(configService.get_extension_mcp_tools_path(), "local", tid)
    )

    os.makedirs(target_dir, exist_ok=True)

    if os.path.exists(target_dir):
        shutil.rmtree(target_dir)
    shutil.copytree(source_dir, target_dir)

    index_path = _mcp_tools_index_path()
    tools_index = _read_mcp_tools_index(index_path)
    tool_item = next((x for x in tools_index if _safe_text(str(x.get("id") or "")) == tid), None)

    tool_name = (tool_item.get("name") if tool_item else None) or "未命名MCP Tool"
    description = (tool_item.get("description") if tool_item else None) or ""
    create_time = (tool_item.get("createTime") if tool_item else None) or fTime.now()
    build_time = fTime.now()

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_tools_path(), "tools.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == tid:
            item["localPath"] = f"mcp/tools/local/{tid}"
            item["buildTime"] = build_time
            item["name"] = tool_name
            item["description"] = description
            if "active" not in item:
                item["active"] = True
            found = True
            break

    if not found:
        built_data.append({
            "id": tid,
            "localPath": f"mcp/tools/local/{tid}",
            "createTime": create_time,
            "buildTime": build_time,
            "name": tool_name,
            "description": description,
            "active": True,
        })

    try:
        os.makedirs(os.path.dirname(built_index_path), exist_ok=True)
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_mcp_tool_settings"))

    tool_version = "0.0.1"
    if isinstance(tool_item, dict):
        tool_version = _safe_text(str(tool_item.get("version") or "")) or "0.0.1"
    export_info = _export_built_package(
        extension_type="mcpTool",
        extension_id=tid,
        name=str(tool_name or ""),
        version=tool_version,
        description=str(description or ""),
        package_dir=target_dir,
        funcs_candidates=[
            os.path.join(source_dir, "funcs.json"),
            os.path.join(target_dir, "funcs.json"),
        ],
    )
    return Resp.ok({"success": True, "active": True, "export": export_info})


@extensionApp.get("/getMcpToolBuildStatus/{tool_id}")
async def get_mcp_tool_build_status(tool_id: str):
    tid = _safe_text(tool_id)
    if not tid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_tools_path(), "tools.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    for item in built_data:
        if item.get("id") == tid:
            return Resp.ok({
                "isBuilt": True,
                "active": item.get("active", False),
            })

    return Resp.ok({
        "isBuilt": False,
        "active": False,
    })


@extensionApp.post("/toggleMcpToolActive")
async def toggle_mcp_tool_active(input: ToggleMcpToolActiveInput):
    tid = _safe_text(input.toolId)
    if not tid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_tools_path(), "tools.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == tid:
            item["active"] = input.active
            found = True
            break

    if not found:
        raise HTTPException(status_code=404, detail=i18n_t("errors.no_built_mcp_tool_record_was_found"))

    try:
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_update_mcp_tool_status"))

    return Resp.ok({"success": True})


@extensionApp.get("/getMcpServer/{server_id}")
async def get_mcp_server(server_id: str):
    sid = _safe_text(server_id)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_id_cannot_be_empty"))

    index_path = _mcp_servers_index_path()
    _ensure_mcp_servers_index(index_path)
    servers_index = _read_mcp_servers_index(index_path)
    item = next((x for x in servers_index if _safe_text(x.get("id")) == sid), None)
    if not item:
        raise HTTPException(status_code=404, detail=i18n_t("errors.mcp_server_not_found"))

    transport_type = _safe_text(item.get("transportType"))
    if not transport_type:
        transport_type = _safe_text(item.get("transportTyp")) or "stdio"
    args = item.get("args")
    if isinstance(args, list):
        normalized_args = [str(x or "") for x in args]
    else:
        normalized_args = [str(args or "")] if _safe_text(str(args or "")) else []

    item["transportType"] = transport_type
    item["transportTyp"] = transport_type
    item["args"] = normalized_args
    item["githubUrl"] = _safe_text(item.get("githubUrl")) or None
    return Resp.ok(item)


@extensionApp.post("/updateMcpServer")
async def update_mcp_server(input: UpdateMcpServerInput):
    sid = _safe_text(input.id)
    name = _safe_text(input.name)
    description = _safe_text(input.description) or None
    command = _safe_text(input.command)
    transport_type = _safe_text(input.transportType) or "stdio"
    github_url = _safe_text(input.githubUrl) or None
    args = (
        [str(x or "").strip() for x in (input.args or []) if str(x or "").strip()]
        if isinstance(input.args, list)
        else []
    )

    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_id_cannot_be_empty"))
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_name_cannot_be_empty"))
    if not re.fullmatch(r"[A-Za-z]+", name):
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_name_must_be_in_english"))
    if not command:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_command_cannot_be_empty"))
    if not github_url:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_github_url_cannot_be_empty"))

    index_path = _mcp_servers_index_path()
    _ensure_mcp_servers_index(index_path)
    servers_index = _read_mcp_servers_index(index_path)
    item = next((x for x in servers_index if _safe_text(x.get("id")) == sid), None)
    if not item:
        raise HTTPException(status_code=404, detail=i18n_t("errors.mcp_server_not_found"))

    now = fTime.now()
    item["name"] = name
    item["description"] = description
    item["command"] = command
    item["transportType"] = transport_type
    item["transportTyp"] = transport_type
    item["args"] = args
    item["githubUrl"] = github_url
    item["lastUpdatedTime"] = now

    _write_mcp_servers_index(index_path, servers_index)
    return Resp.ok(item)


@extensionApp.post("/buildMcpServer")
async def build_mcp_server(input: BuildMcpServerInput):
    sid = _safe_text(input.serverId)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_id_cannot_be_empty"))

    index_path = _mcp_servers_index_path()
    _ensure_mcp_servers_index(index_path)
    servers_index = _read_mcp_servers_index(index_path)
    server_item = next((x for x in servers_index if _safe_text(str(x.get("id") or "")) == sid), None)
    if not server_item:
        raise HTTPException(status_code=404, detail=i18n_t("errors.mcp_server_not_found"))

    server_name = _safe_text(server_item.get("name")) or "未命名MCP Server"
    description = _safe_text(server_item.get("description")) or ""
    command = _safe_text(server_item.get("command")) or "uv"
    transport_type = _safe_text(server_item.get("transportType") or server_item.get("transportTyp")) or "stdio"
    args = server_item.get("args", [])
    github_url = _safe_text(server_item.get("githubUrl")) or ""
    create_time = _safe_text(server_item.get("createTime")) or fTime.now()
    build_time = fTime.now()

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_servers_path(), "servers.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == sid:
            item["buildTime"] = build_time
            item["name"] = server_name
            item["description"] = description
            item["command"] = command
            item["transportType"] = transport_type
            item["args"] = args
            item["githubUrl"] = github_url
            if "active" not in item:
                item["active"] = True
            found = True
            break

    if not found:
        built_data.append({
            "id": sid,
            "createTime": create_time,
            "buildTime": build_time,
            "name": server_name,
            "description": description,
            "command": command,
            "transportType": transport_type,
            "args": args,
            "githubUrl": github_url,
            "active": True,
        })

    try:
        os.makedirs(os.path.dirname(built_index_path), exist_ok=True)
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_mcp_server_settings"))

    export_info: Dict[str, Any] = {"exported": False}
    export_dir = get_export_dir("mcpServer", sid)
    if export_dir:
        with tempfile.TemporaryDirectory() as tmp_dir:
            fileService.write_json(
                os.path.join(tmp_dir, "server.json"),
                {
                    "id": sid,
                    "name": server_name,
                    "description": description,
                    "command": command,
                    "transportType": transport_type,
                    "args": args if isinstance(args, list) else [],
                    "githubUrl": github_url,
                },
            )
            try:
                export_info = export_build_package(
                    export_dir,
                    extension_type="mcpServer",
                    extension_id=sid,
                    name=server_name,
                    version=_safe_text(str(server_item.get("version") or "")) or "0.0.1",
                    description=description,
                    package_dir=tmp_dir,
                    funcs_candidates=[],
                )
            except BuildExportError as exc:
                raise HTTPException(
                    status_code=500,
                    detail=i18n_t("errors.failed_to_export_build_result", detail=str(exc)),
                )

    return Resp.ok({"success": True, "active": True, "export": export_info})


@extensionApp.get("/getMcpServerBuildStatus/{server_id}")
async def get_mcp_server_build_status(server_id: str):
    sid = _safe_text(server_id)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_servers_path(), "servers.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    for item in built_data:
        if item.get("id") == sid:
            return Resp.ok({
                "isBuilt": True,
                "active": item.get("active", False),
            })

    return Resp.ok({
        "isBuilt": False,
        "active": False,
    })


@extensionApp.post("/toggleMcpServerActive")
async def toggle_mcp_server_active(input: ToggleMcpServerActiveInput):
    sid = _safe_text(input.serverId)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_server_id_cannot_be_empty"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_mcp_servers_path(), "servers.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if not isinstance(built_data, list):
            built_data = []
    except Exception:
        built_data = []

    found = False
    for item in built_data:
        if item.get("id") == sid:
            item["active"] = input.active
            found = True
            break

    if not found:
        raise HTTPException(status_code=404, detail=i18n_t("errors.no_built_mcp_server_record_was_found"))

    try:
        fileService.write_json(built_index_path, built_data)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_update_mcp_server_status"))

    return Resp.ok({"success": True})


@extensionApp.get("/getPlugin/{plugin_id}")
async def get_plugin(plugin_id: str):
    pid = _safe_text(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    detail_path = _plugin_detail_path(pid)
    try:
        detail = fileService.read_json_to_dict(detail_path, True)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_plugin_info"))
    if not isinstance(detail, dict):
        detail = {}
    detail["id"] = pid
    detail["exportDir"] = get_export_dir("app", pid)
    return Resp.ok(detail)


@extensionApp.get("/getExportDir")
async def get_extension_export_dir(extensionType: str, extensionId: str):
    ext_type = _safe_text(extensionType)
    ext_id = _safe_text(extensionId)
    if ext_type not in EXTENSION_TYPES:
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.unknown_extension_type", detail=ext_type),
        )
    if not ext_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.extension_id_cannot_be_empty"))
    return Resp.ok({"exportDir": get_export_dir(ext_type, ext_id)})


@extensionApp.post("/updateExportDir")
async def update_extension_export_dir(input: UpdateExportDirInput):
    ext_type = _safe_text(input.extensionType)
    ext_id = _safe_text(input.extensionId)
    if ext_type not in EXTENSION_TYPES:
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.unknown_extension_type", detail=ext_type),
        )
    if not ext_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.extension_id_cannot_be_empty"))
    try:
        saved = set_export_dir(ext_type, ext_id, input.exportDir)
    except ValueError as exc:
        detail = str(exc)
        if detail == "empty-id":
            raise HTTPException(status_code=400, detail=i18n_t("errors.extension_id_cannot_be_empty"))
        if detail in EXTENSION_TYPES or not detail:
            raise HTTPException(
                status_code=400,
                detail=i18n_t("errors.unknown_extension_type", detail=ext_type),
            )
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.export_directory_is_not_a_folder", detail=detail),
        )
    return Resp.ok({"exportDir": saved})


@extensionApp.post("/createPlugin")
async def create_plugin(input: CreatePluginInput):
    name = _safe_text(input.name)
    description = _safe_text(input.description) or None
    icon = _safe_text(input.icon) or None
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_name_cannot_be_empty"))

    now = fTime.now()
    plugins_root = _plugins_root_dir()
    os.makedirs(plugins_root, exist_ok=True)

    plugin_id = uuid.uuid4().__str__()
    plugin_dir = os.path.normpath(os.path.join(plugins_root, plugin_id))
    files_dir = os.path.normpath(os.path.join(plugin_dir, "files"))

    if os.path.exists(plugin_dir):
        raise HTTPException(status_code=409, detail=i18n_t("errors.plugin_directory_already_exists"))

    try:
        os.makedirs(files_dir, exist_ok=True)

        entry_board = _new_board_template(now)
        fileService.write_json(os.path.join(files_dir, "main.json"), entry_board)

        app_detail = {
            "id": plugin_id,
            "name": name,
            "description": description,
            "icon": icon,
            "version": "0.01",
            "entry": "files/main.json",
            "createTime": now,
            "lastUpdatedTime": now,
        }
        fileService.write_json(os.path.join(plugin_dir, "app.json"), app_detail)

        index_path = _apps_index_path()
        apps_index = _read_apps_index(index_path)
        new_item: Dict[str, Any] = {
            "id": plugin_id,
            "name": name,
            "description": description,
            "icon": icon,
            "createTime": now,
            "lastUpdatedTime": now,
        }
        apps_index.append(new_item)
        _write_apps_index(index_path, apps_index)
        return Resp.ok(new_item)
    except HTTPException:
        raise
    except Exception as e:
        try:
            fileService.remove(plugin_dir, True)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_create_plugin", detail=e))


@extensionApp.post("/updatePlugin")
async def update_plugin(input: UpdatePluginInput):
    pid = _safe_text(input.id)
    name = _safe_text(input.name)
    description = _safe_text(input.description) or None
    icon = _safe_text(input.icon) or None

    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_name_cannot_be_empty"))

    detail_path = _plugin_detail_path(pid)
    try:
        detail = fileService.read_json_to_dict(detail_path, True)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_read_plugin_info"))

    if not isinstance(detail, dict):
        detail = {}

    now = fTime.now()
    detail["id"] = pid
    detail["name"] = name
    detail["description"] = description
    detail["icon"] = icon
    detail["lastUpdatedTime"] = now

    try:
        fileService.write_json(detail_path, detail)
    except Exception:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_save_plugin_info"))

    index_path = _apps_index_path()
    apps_index = _read_apps_index(index_path)
    did_update = False
    for it in apps_index:
        if _safe_text(str(it.get("id") or "")) == pid:
            it["name"] = name
            it["description"] = description
            it["icon"] = icon
            it["lastUpdatedTime"] = now
            did_update = True
            break

    if not did_update:
        apps_index.append(
            {
                "id": pid,
                "name": name,
                "description": description,
                "icon": icon,
                "createTime": detail.get("createTime") or now,
                "lastUpdatedTime": now,
            }
        )

    _write_apps_index(index_path, apps_index)
    return Resp.ok(detail)


@extensionApp.post("/deletePlugin")
async def delete_plugin(input: DeletePluginInput):
    pid = _safe_text(input.id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))

    index_path = _apps_index_path()
    apps_index = _read_apps_index(index_path)
    existed = next(
        (item for item in apps_index if _safe_text(str(item.get("id") or "")) == pid),
        None,
    )
    if not existed:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))

    next_apps_index = [
        item for item in apps_index if _safe_text(str(item.get("id") or "")) != pid
    ]
    _write_apps_index(index_path, next_apps_index)

    plugin_path = _plugin_dir(pid)
    if os.path.exists(plugin_path):
        try:
            fileService.remove(plugin_path, True)
        except Exception:
            raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_delete_the_plugin_directory"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_apps_path(), "apps.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if isinstance(built_data, list):
            next_built_data = [
                item for item in built_data if _safe_text(str(item.get("id") or "")) != pid
            ]
            if len(next_built_data) != len(built_data):
                fileService.write_json(built_index_path, next_built_data)
    except Exception:
        pass

    built_local_dir = os.path.normpath(
        os.path.join(configService.get_extension_apps_path(), "local", pid)
    )
    if os.path.exists(built_local_dir):
        try:
            fileService.remove(built_local_dir, True)
        except Exception:
            pass

    return Resp.ok({"id": pid})


@extensionApp.post("/createSkill")
async def create_skill(
    mode: str = Form("custom"),
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    url: Optional[str] = Form(None),
    folderName: Optional[str] = Form(None),
    zipFile: Optional[UploadFile] = File(None),
    files: Optional[List[UploadFile]] = File(None),
):
    current_mode = _safe_text(mode).lower() or "custom"
    if current_mode not in ("custom", "local", "url"):
        raise HTTPException(status_code=400, detail=i18n_t("errors.unsupported_skill_creation_type"))

    now = fTime.now()
    skill_id = uuid.uuid4().__str__()
    skills_root = _skills_root_dir()
    skill_path = _skill_dir(skill_id)
    skill_name = ""
    skill_desc = _safe_text(description) or None
    os.makedirs(skills_root, exist_ok=True)

    if os.path.exists(skill_path):
        raise HTTPException(status_code=409, detail=i18n_t("errors.skill_directory_already_exists"))

    try:
        os.makedirs(skill_path, exist_ok=True)

        if current_mode == "custom":
            skill_name = _safe_text(name)
            if not skill_name:
                raise HTTPException(status_code=400, detail=i18n_t("errors.skill_name_cannot_be_empty"))
            if not skill_desc:
                raise HTTPException(status_code=400, detail=i18n_t("errors.skill_description_cannot_be_empty"))
        elif current_mode == "url":
            skill_url = _safe_text(url)
            if not skill_url:
                raise HTTPException(status_code=400, detail=i18n_t("errors.skill_url_cannot_be_empty"))
            if not (
                skill_url.startswith("http://") or skill_url.startswith("https://")
            ):
                raise HTTPException(status_code=400, detail=i18n_t("errors.invalid_skill_url"))

            downloaded_filename = _build_download_filename_from_url(skill_url)
            skill_name = _skill_name_from_zip_filename(downloaded_filename)
            if not skill_name:
                raise HTTPException(status_code=400, detail=i18n_t("errors.could_not_detect_the_skill_archive_name"))
            if not downloaded_filename.lower().endswith(".zip"):
                raise HTTPException(status_code=400, detail=i18n_t("errors.skill_url_must_point_to_a_zip_file"))

            with tempfile.TemporaryDirectory() as tmp_dir:
                local_zip_path = os.path.normpath(
                    os.path.join(tmp_dir, downloaded_filename)
                )
                download_result = fileService.download_open_file(skill_url, local_zip_path)
                if not download_result or not os.path.exists(local_zip_path):
                    raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_download_skill"))
                _extract_zip_to_dir(local_zip_path, skill_path)
        else:
            upload_files = [it for it in (files or []) if it is not None]
            if zipFile is not None:
                skill_name = _skill_name_from_zip_filename(zipFile.filename)
                if not skill_name:
                    raise HTTPException(status_code=400, detail=i18n_t("errors.zip_file_name_cannot_be_empty"))
                if not _safe_text(zipFile.filename).lower().endswith(".zip"):
                    raise HTTPException(status_code=400, detail=i18n_t("errors.only_zip_files_are_supported"))
                with tempfile.TemporaryDirectory() as tmp_dir:
                    zip_name = os.path.basename(_safe_text(zipFile.filename))
                    zip_path = os.path.normpath(os.path.join(tmp_dir, zip_name))
                    with open(zip_path, "wb") as wf:
                        shutil.copyfileobj(zipFile.file, wf)
                    _extract_zip_to_dir(zip_path, skill_path)
            elif len(upload_files) > 0:
                raw_folder_name = _safe_text(folderName)
                first_path = _safe_text(upload_files[0].filename)
                if not raw_folder_name:
                    raw_folder_name = _safe_text(first_path.replace("\\", "/").split("/")[0])
                skill_name = raw_folder_name or f"skill_{skill_id[:8]}"
                top_folder = raw_folder_name.replace("\\", "/")
                for upload_item in upload_files:
                    file_path = _safe_text(upload_item.filename).replace("\\", "/")
                    if not file_path:
                        continue
                    if top_folder and file_path.startswith(top_folder + "/"):
                        file_path = file_path[len(top_folder) + 1 :]
                    if not file_path:
                        continue
                    target_path = os.path.normpath(os.path.join(skill_path, file_path))
                    if not _is_path_inside(skill_path, target_path):
                        raise HTTPException(status_code=400, detail=i18n_t("errors.illegal_file_path"))
                    os.makedirs(os.path.dirname(target_path), exist_ok=True)
                    with open(target_path, "wb") as wf:
                        shutil.copyfileobj(upload_item.file, wf)
            else:
                raise HTTPException(status_code=400, detail=i18n_t("errors.select_a_zip_file_or_a_folder"))

        _ensure_default_skill_md(skill_path)

        index_path = _skills_index_path()
        skills_index = _read_skills_index(index_path)
        new_item: Dict[str, Any] = {
            "id": skill_id,
            "name": skill_name,
            "description": skill_desc,
            "createTime": now,
            "lastUpdatedTime": now,
        }
        skills_index.append(new_item)
        _write_skills_index(index_path, skills_index)
        return Resp.ok(new_item)
    except HTTPException:
        try:
            fileService.remove(skill_path, True)
        except Exception:
            pass
        raise
    except Exception as e:
        try:
            fileService.remove(skill_path, True)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_create_skill", detail=e))


@extensionApp.post("/updateSkill")
async def update_skill(input: UpdateSkillInput):
    sid = _safe_text(input.id)
    name = _safe_text(input.name)
    description = _safe_text(input.description) or None

    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_id_cannot_be_empty"))
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_name_cannot_be_empty"))

    index_path = _skills_index_path()
    skills_index = _read_skills_index(index_path)
    target_item: Optional[Dict[str, Any]] = None
    for item in skills_index:
        if _safe_text(str(item.get("id") or "")) != sid:
            continue
        item["name"] = name
        item["description"] = description
        item["lastUpdatedTime"] = fTime.now()
        target_item = item
        break

    if target_item is None:
        raise HTTPException(status_code=404, detail=i18n_t("errors.skill_record_not_found"))

    _write_skills_index(index_path, skills_index)
    return Resp.ok(target_item)


@extensionApp.post("/deleteSkill")
async def delete_skill(input: DeleteSkillInput):
    sid = _safe_text(input.id)
    if not sid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.skill_id_cannot_be_empty"))

    index_path = _skills_index_path()
    skills_index = _read_skills_index(index_path)
    existed = next(
        (item for item in skills_index if _safe_text(str(item.get("id") or "")) == sid),
        None,
    )
    if not existed:
        raise HTTPException(status_code=404, detail=i18n_t("errors.skill_record_not_found"))

    next_skills_index = [
        item for item in skills_index if _safe_text(str(item.get("id") or "")) != sid
    ]
    _write_skills_index(index_path, next_skills_index)

    skill_path = _skill_dir(sid)
    if os.path.exists(skill_path):
        try:
            fileService.remove(skill_path, True)
        except Exception:
            raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_delete_the_skill_directory"))

    built_index_path = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "skills.json")
    )
    try:
        built_data = fileService.read_json_to_dict(built_index_path, True)
        if isinstance(built_data, list):
            next_built_data = [
                item for item in built_data if _safe_text(str(item.get("id") or "")) != sid
            ]
            if len(next_built_data) != len(built_data):
                fileService.write_json(built_index_path, next_built_data)
    except Exception:
        pass

    built_local_dir = os.path.normpath(
        os.path.join(configService.get_extension_skills_path(), "local", sid)
    )
    if os.path.exists(built_local_dir):
        try:
            fileService.remove(built_local_dir, True)
        except Exception:
            pass

    return Resp.ok({"id": sid})


@extensionApp.post("/createMcpTool")
async def create_mcp_tool(
    mode: str = Form("custom"),
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    url: Optional[str] = Form(None),
    folderName: Optional[str] = Form(None),
    zipFile: Optional[UploadFile] = File(None),
    files: Optional[List[UploadFile]] = File(None),
):
    current_mode = _safe_text(mode).lower() or "custom"
    if current_mode not in ("custom", "local", "url"):
        raise HTTPException(status_code=400, detail=i18n_t("errors.unsupported_mcp_tool_creation_type"))

    now = fTime.now()
    tool_id = uuid.uuid4().__str__()
    tools_root = _mcp_tools_root_dir()
    tool_path = _mcp_tool_dir(tool_id)
    tool_name = ""
    tool_desc = _safe_text(description) or None
    os.makedirs(tools_root, exist_ok=True)

    if os.path.exists(tool_path):
        raise HTTPException(status_code=409, detail=i18n_t("errors.mcp_tool_directory_already_exists"))

    try:
        os.makedirs(tool_path, exist_ok=True)

        if current_mode == "custom":
            tool_name = _safe_text(name)
            if not tool_name:
                raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_name_cannot_be_empty"))
        elif current_mode == "url":
            tool_url = _safe_text(url)
            if not tool_url:
                raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_url_cannot_be_empty"))
            if not (tool_url.startswith("http://") or tool_url.startswith("https://")):
                raise HTTPException(status_code=400, detail=i18n_t("errors.invalid_mcp_tool_url"))

            downloaded_filename = _build_download_filename_from_url(tool_url)
            tool_name = _skill_name_from_zip_filename(downloaded_filename)
            if not tool_name:
                raise HTTPException(status_code=400, detail=i18n_t("errors.could_not_detect_the_mcp_tool_archive_name"))
            if not downloaded_filename.lower().endswith(".zip"):
                raise HTTPException(status_code=400, detail=i18n_t("errors.mcp_tool_url_must_point_to_a_zip_file"))

            with tempfile.TemporaryDirectory() as tmp_dir:
                local_zip_path = os.path.normpath(
                    os.path.join(tmp_dir, downloaded_filename)
                )
                download_result = fileService.download_open_file(tool_url, local_zip_path)
                if not download_result or not os.path.exists(local_zip_path):
                    raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_download_mcp_tool"))
                _extract_zip_to_dir(local_zip_path, tool_path)
        else:
            upload_files = [it for it in (files or []) if it is not None]
            if zipFile is not None:
                tool_name = _skill_name_from_zip_filename(zipFile.filename)
                if not tool_name:
                    raise HTTPException(status_code=400, detail=i18n_t("errors.zip_file_name_cannot_be_empty"))
                if not _safe_text(zipFile.filename).lower().endswith(".zip"):
                    raise HTTPException(status_code=400, detail=i18n_t("errors.only_zip_files_are_supported"))
                with tempfile.TemporaryDirectory() as tmp_dir:
                    zip_name = os.path.basename(_safe_text(zipFile.filename))
                    zip_path = os.path.normpath(os.path.join(tmp_dir, zip_name))
                    with open(zip_path, "wb") as wf:
                        shutil.copyfileobj(zipFile.file, wf)
                    _extract_zip_to_dir(zip_path, tool_path)
            elif len(upload_files) > 0:
                raw_folder_name = _safe_text(folderName)
                first_path = _safe_text(upload_files[0].filename)
                if not raw_folder_name:
                    raw_folder_name = _safe_text(first_path.replace("\\", "/").split("/")[0])
                tool_name = raw_folder_name or f"tool_{tool_id[:8]}"
                top_folder = raw_folder_name.replace("\\", "/")
                for upload_item in upload_files:
                    file_path = _safe_text(upload_item.filename).replace("\\", "/")
                    if not file_path:
                        continue
                    if top_folder and file_path.startswith(top_folder + "/"):
                        file_path = file_path[len(top_folder) + 1 :]
                    if not file_path:
                        continue
                    target_path = os.path.normpath(os.path.join(tool_path, file_path))
                    if not _is_path_inside(tool_path, target_path):
                        raise HTTPException(status_code=400, detail=i18n_t("errors.illegal_file_path"))
                    os.makedirs(os.path.dirname(target_path), exist_ok=True)
                    with open(target_path, "wb") as wf:
                        shutil.copyfileobj(upload_item.file, wf)
            else:
                raise HTTPException(status_code=400, detail=i18n_t("errors.select_a_zip_file_or_a_folder"))

        _ensure_default_mcp_tool_py(tool_path)

        index_path = _mcp_tools_index_path()
        tools_index = _read_mcp_tools_index(index_path)
        new_item: Dict[str, Any] = {
            "id": tool_id,
            "name": tool_name,
            "description": tool_desc,
            "language": "python",
            "createTime": now,
            "lastUpdatedTime": now,
        }
        tools_index.append(new_item)
        _write_mcp_tools_index(index_path, tools_index)
        return Resp.ok(new_item)
    except HTTPException:
        try:
            fileService.remove(tool_path, True)
        except Exception:
            pass
        raise
    except Exception as e:
        try:
            fileService.remove(tool_path, True)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_create_mcp_tool", detail=e))

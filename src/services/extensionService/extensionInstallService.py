import os
import sqlite3
import tempfile
import zipfile
from typing import Any, Dict, List, Optional

import requests
from d_types import ExtensionInput
from fastapi import HTTPException

from d_types import Resp
from services import configService, fileService
from locales import t as i18n_t
from utils.extensionCatalog.localImport import (
    LocalImportError,
    import_local_zip,
    is_local_import,
    local_package_path,
)
from utils.extensionCatalog.releaseUrl import is_allowed_plugin_download_url, urls_for_build_code
from utils.extensionCatalog.repoInstall import RepoInstallError, resolve_repo_release
from utils.extensionCatalog.semver import satisfies

# 获取插件安装路径
def get_install_path(extension_type:str):
    if extension_type == "app":
        return configService.get_extension_apps_path()
    elif extension_type == "skill":
        return configService.get_extension_skills_path()
    elif extension_type == "mcpTool":
        return configService.get_extension_mcp_tools_path()
    elif extension_type == "mcpServer":
        return configService.get_extension_mcp_servers_path()
    elif extension_type == "func":
        return configService.get_extension_functions_path()
    elif extension_type == "workFlow":
        return configService.get_extension_workflows_path()
    elif extension_type == "bespokePlugin":
        return configService.get_extension_bespoke_plugins_path()
    elif extension_type == "collection":
        return configService.get_extension_collections_path()
    else:
        raise ValueError(i18n_t("errors.unknown_extension_type", detail=extension_type))

# 安装信息路径
def get_install_info_path(extension_type:str):
    return os.path.normpath(os.path.join(get_install_path(extension_type), "install.json"))


def _safe_text(v: Optional[str]) -> str:
    return str(v or "").strip()


def _extract_zip_to_dir(zip_path: str, target_dir: str) -> None:
    with zipfile.ZipFile(zip_path, "r") as zip_ref:
        zip_ref.extractall(target_dir)


def _is_path_inside(parent_path: str, candidate_path: str) -> bool:
    parent = os.path.abspath(parent_path)
    candidate = os.path.abspath(candidate_path)
    try:
        return os.path.commonpath([parent, candidate]) == parent
    except Exception:
        return False


def _read_install_info(install_info_path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(install_info_path, True)
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict)]
    except Exception:
        pass
    return []


def _write_install_info(install_info_path: str, install_info: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(install_info_path), exist_ok=True)
    fileService.write_json(install_info_path, install_info)


def _upsert_install_info(
    install_info_path: str,
    extension_id: str,
    extension_type: str,
    version_id: str,
    version: str,
    install_path: str,
) -> None:
    install_info = _read_install_info(install_info_path)
    found = False
    for item in install_info:
        if item.get("extensionId") == extension_id:
            item["extensionType"] = extension_type
            item["versionId"] = version_id
            item["version"] = version
            item["installPath"] = install_path
            item["active"] = True
            found = True
            break

    if not found:
        install_info.append(
            {
                "extensionId": extension_id,
                "extensionType": extension_type,
                "versionId": version_id,
                "version": version,
                "installPath": install_path,
                "active": True,
            }
        )

    _write_install_info(install_info_path, install_info)


def _lookup_engines(extension_id: str) -> str:
    sqlite_path = os.path.normpath(os.path.join(configService.get_queries_path(), "extension.sqlite"))
    if not extension_id or not os.path.exists(sqlite_path):
        return ""
    conn = None
    try:
        conn = sqlite3.connect(sqlite_path)
        columns = {str(row[1] or "") for row in conn.execute("pragma table_info(extension_search_exports)")}
        if "engines" not in columns:
            return ""
        row = conn.execute(
            "select engines from extension_search_exports where extension_id = ?",
            (extension_id,),
        ).fetchone()
        if not row:
            return ""
        return str(row[0] or "").strip()
    except Exception as exc:
        print(f"[install_extension] 读取 engines 失败: {exc}")
        return ""
    finally:
        if conn:
            conn.close()


def _lookup_catalog_release(extension_id: str) -> Dict[str, str]:
    empty = {
        "code": "",
        "version": "",
        "release_tag": "",
        "github_repo": "",
        "gitee_repo": "",
        "download_url": "",
        "fallback_download_url": "",
        "github_download_url": "",
        "gitee_download_url": "",
    }
    sqlite_path = os.path.normpath(os.path.join(configService.get_queries_path(), "extension.sqlite"))
    if not extension_id or not os.path.exists(sqlite_path):
        return empty
    conn = None
    try:
        conn = sqlite3.connect(sqlite_path)
        columns = {str(row[1] or "") for row in conn.execute("pragma table_info(extension_search_exports)")}
        wanted = tuple(empty.keys())
        selected = [name for name in wanted if name in columns]
        if not selected:
            return empty
        row = conn.execute(
            f"select {', '.join(selected)} from extension_search_exports where extension_id = ?",
            (extension_id,),
        ).fetchone()
        if not row:
            return empty
        found = dict(empty)
        for index, name in enumerate(selected):
            found[name] = str(row[index] or "").strip()
        return found
    except Exception as exc:
        print(f"[install_extension] 读取构建码失败: {exc}")
        return empty
    finally:
        if conn:
            conn.close()


def _assert_engine_compatible(extension_id: str) -> None:
    engines = _lookup_engines(extension_id)
    if engines and not satisfies(configService.get_app_version(), engines):
        raise HTTPException(status_code=400, detail=i18n_t("errors.extension_engine_not_compatible"))


_DOWNLOAD_HEADERS = {
    "User-Agent": "fat-notes",
    "Accept": "application/octet-stream",
}


def _candidate_urls(*urls: str) -> List[str]:
    seen = set()
    result: List[str] = []
    for url in urls:
        text = _safe_text(url)
        if not text or text in seen:
            continue
        seen.add(text)
        if is_allowed_plugin_download_url(text):
            result.append(text)
    return result


def _write_zip_bytes(content: bytes, dest: str) -> bool:
    if len(content) < 4 or not content.startswith(b"PK"):
        return False
    with open(dest, "wb") as handle:
        handle.write(content)
    return True


def _download_once(url: str, dest: str, trust_env: bool) -> bool:
    session = requests.Session()
    session.trust_env = trust_env
    try:
        response = session.get(
            url,
            timeout=(15, 60),
            headers=_DOWNLOAD_HEADERS,
            allow_redirects=True,
        )
        content = response.content or b""
        if response.status_code == 200 and _write_zip_bytes(content, dest):
            return True
        print(
            f"[install_extension] 下载失败: {url} proxy={trust_env} "
            f"status={response.status_code} len={len(content)}"
        )
        return False
    except Exception as exc:
        print(f"[install_extension] 下载失败: {url} proxy={trust_env} {type(exc).__name__}: {exc}")
        return False


def _download_release_zip(url: str, dest: str) -> bool:
    # 本机系统代理（如 127.0.0.1 上的代理客户端）断开时，再直连试一次。
    for trust_env in (True, False):
        if os.path.exists(dest):
            os.remove(dest)
        if _download_once(url, dest, trust_env):
            return True
    return False


def _download_with_fallback(urls: List[str], dest: str) -> None:
    candidates = _candidate_urls(*urls)
    if not candidates:
        raise HTTPException(status_code=400, detail=i18n_t("errors.download_url_host_not_allowed"))
    for url in candidates:
        if _download_release_zip(url, dest):
            return
    raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_download_plugin"))


def _install_zip_file(
    extension_id: str,
    extension_type: str,
    version_id: str,
    version: str,
    zip_path: str,
) -> str:
    try:
        install_path = get_install_path(extension_type)
        install_info_path = get_install_info_path(extension_type)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    target_dir = os.path.normpath(os.path.join(install_path, "remote", extension_id))
    if not _is_path_inside(install_path, target_dir):
        raise HTTPException(status_code=400, detail=i18n_t("errors.illegal_plugin_install_path"))

    if os.path.exists(target_dir):
        fileService.remove(target_dir, True)
    os.makedirs(target_dir, exist_ok=True)
    _extract_zip_to_dir(zip_path, target_dir)

    try:
        _upsert_install_info(
            install_info_path=install_info_path,
            extension_id=extension_id,
            extension_type=extension_type,
            version_id=version_id,
            version=version,
            install_path=target_dir,
        )
    except Exception:
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.plugin_installed_but_saving_the_install_record_f"),
        )
    return target_dir


def _install_response(
    extension_id: str,
    extension_type: str,
    version_id: str,
    version: str,
    target_dir: str,
):
    return Resp.ok(
        {
            "success": True,
            "extensionId": extension_id,
            "extensionType": extension_type,
            "versionId": version_id,
            "version": version,
            "installPath": target_dir,
        }
    )


# 安装插件
def install_extension(input: ExtensionInput.IntallExtensionInput):
    extension_id = _safe_text(input.extensionId)
    download_url = _safe_text(input.downloadUrl)
    fallback_url = _safe_text(getattr(input, "fallbackDownloadUrl", ""))
    extension_type = _safe_text(input.extensionType)
    version_id = _safe_text(input.versionId)
    version = _safe_text(input.version)

    if not extension_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not extension_type:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_type_cannot_be_empty"))

    queries_dir = configService.get_queries_path()
    if is_local_import(queries_dir, extension_id):
        _assert_engine_compatible(extension_id)
        package = local_package_path(queries_dir, extension_id)
        if not package:
            raise HTTPException(status_code=400, detail=i18n_t("errors.local_plugin_package_missing"))
        target_dir = _install_zip_file(extension_id, extension_type, version_id, version, package)
        return _install_response(extension_id, extension_type, version_id, version, target_dir)

    catalog = _lookup_catalog_release(extension_id)
    composed_url, composed_fallback, _package = urls_for_build_code(
        catalog["code"],
        catalog["version"],
        catalog["release_tag"],
        catalog["github_repo"],
        catalog["gitee_repo"],
    )
    download_urls = [
        composed_url,
        composed_fallback,
        catalog["gitee_download_url"],
        catalog["download_url"],
        catalog["github_download_url"],
        catalog["fallback_download_url"],
        download_url,
        fallback_url,
    ]
    if not _candidate_urls(*download_urls):
        if not download_url and not composed_url:
            raise HTTPException(status_code=400, detail=i18n_t("errors.download_url_cannot_be_empty"))
        raise HTTPException(status_code=400, detail=i18n_t("errors.download_url_host_not_allowed"))
    _assert_engine_compatible(extension_id)

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_zip_path = os.path.normpath(os.path.join(tmp_dir, f"{extension_id}.zip"))
        _download_with_fallback(download_urls, tmp_zip_path)
        if not os.path.exists(tmp_zip_path):
            raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_download_plugin"))
        target_dir = _install_zip_file(extension_id, extension_type, version_id, version, tmp_zip_path)

    return _install_response(extension_id, extension_type, version_id, version, target_dir)


_REPO_INSTALL_ERRORS = {
    "invalid_url": "errors.repo_url_invalid",
    "funcs_not_found": "errors.repo_funcs_not_found",
    "funcs_invalid": "errors.repo_funcs_invalid",
    "version_missing": "errors.repo_funcs_version_missing",
    "release_url_invalid": "errors.repo_release_url_invalid",
}


def _raise_local_catalog(exc: LocalImportError) -> None:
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


def install_from_repo(repo_url: str):
    """按仓库根目录 funcs.json 的版本下载 Release zip 并安装。"""
    try:
        spec = resolve_repo_release(repo_url)
    except RepoInstallError as exc:
        key = _REPO_INSTALL_ERRORS.get(exc.code, "errors.repo_url_invalid")
        if exc.detail:
            raise HTTPException(status_code=400, detail=i18n_t(key, detail=exc.detail))
        raise HTTPException(status_code=400, detail=i18n_t(key))

    if spec.engines and not satisfies(configService.get_app_version(), spec.engines):
        raise HTTPException(status_code=400, detail=i18n_t("errors.extension_engine_not_compatible"))
    _assert_engine_compatible(spec.extension_id)

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_zip_path = os.path.normpath(os.path.join(tmp_dir, f"{spec.extension_id}.zip"))
        _download_with_fallback(spec.download_urls, tmp_zip_path)
        if not os.path.exists(tmp_zip_path):
            raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_download_plugin"))
        try:
            import_local_zip(configService.get_queries_path(), tmp_zip_path)
        except LocalImportError as exc:
            _raise_local_catalog(exc)
        target_dir = _install_zip_file(
            spec.extension_id,
            spec.extension_type,
            spec.version,
            spec.version,
            tmp_zip_path,
        )

    response = _install_response(
        spec.extension_id,
        spec.extension_type,
        spec.version,
        spec.version,
        target_dir,
    )
    data = response.get("data")
    if isinstance(data, dict):
        data["name"] = spec.name
        data["description"] = spec.description
        data["repoUrl"] = spec.repo_url
        data["downloadUrl"] = spec.download_urls[0]
    return response


# 卸载插件
def uninstall_extension(input: ExtensionInput.UninstallExtensionInput):
    extension_id = _safe_text(input.extensionId)
    extension_type = _safe_text(input.extensionType)

    if not extension_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not extension_type:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_type_cannot_be_empty"))

    try:
        install_path = get_install_path(extension_type)
        install_info_path = get_install_info_path(extension_type)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    install_info = _read_install_info(install_info_path)
    remained_install_info: List[Dict[str, Any]] = []
    removed_items: List[Dict[str, Any]] = []
    for item in install_info:
        if item.get("extensionId") == extension_id:
            removed_items.append(item)
            continue
        remained_install_info.append(item)

    candidate_remove_paths: List[str] = []
    for item in removed_items:
        item_install_path = _safe_text(str(item.get("installPath") or ""))
        if item_install_path:
            candidate_remove_paths.append(os.path.normpath(item_install_path))

    default_install_path = os.path.normpath(os.path.join(install_path, "remote", extension_id))
    candidate_remove_paths.append(default_install_path)

    removed_paths: List[str] = []
    for remove_path in candidate_remove_paths:
        if not _is_path_inside(install_path, remove_path):
            continue
        if os.path.exists(remove_path):
            fileService.remove(remove_path, True)
            removed_paths.append(remove_path)

    if removed_items:
        _write_install_info(install_info_path, remained_install_info)

    if not removed_items and not removed_paths:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found_or_not_installed"))

    return Resp.ok(
        {
            "success": True,
            "extensionId": extension_id,
            "extensionType": extension_type,
            "removedInstallInfo": len(removed_items) > 0,
            "removedPaths": removed_paths,
        }
    )

# 获取插件安装信息
def get_install_info(input: ExtensionInput.GetInstallExtensionInfoInput):
    extension_type = _safe_text(input.extensionType)
    extension_types = [
        _safe_text(item)
        for item in (input.extensionTypes or [])
        if _safe_text(item)
    ]
    extension_id = _safe_text(input.extensionId)

    # 兼容旧参数 extensionType，支持新参数 extensionTypes 批量查询
    if extension_type and extension_type not in extension_types:
        extension_types.append(extension_type)
    if not extension_types:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_type_cannot_be_empty"))

    seen = set()
    normalized_extension_types: List[str] = []
    for item in extension_types:
        if item in seen:
            continue
        seen.add(item)
        normalized_extension_types.append(item)

    install_info_by_type: Dict[str, List[Dict[str, Any]]] = {}
    for item_type in normalized_extension_types:
        try:
            install_info_path = get_install_info_path(item_type)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        install_info = _read_install_info(install_info_path)
        if extension_id:
            install_info = [
                item
                for item in install_info
                if _safe_text(str(item.get("extensionId") or "")) == extension_id
            ]
        install_info_by_type[item_type] = install_info

    return Resp.ok(
        {
            "success": True,
            "extensionTypes": normalized_extension_types,
            "extensionId": extension_id or None,
            "installInfoByType": install_info_by_type,
        }
    )


def toggle_extension_active(input: ExtensionInput.ToggleExtensionActiveInput):
    extension_type = _safe_text(input.extensionType)
    extension_id = _safe_text(input.extensionId)
    active = bool(input.active)

    if not extension_type:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_type_cannot_be_empty"))
    if not extension_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))

    try:
        install_info_path = get_install_info_path(extension_type)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    install_info = _read_install_info(install_info_path)
    target_item: Optional[Dict[str, Any]] = None
    for item in install_info:
        item_extension_id = _safe_text(str(item.get("extensionId") or ""))
        if item_extension_id != extension_id:
            continue
        item["active"] = active
        target_item = item
        break

    if target_item is None:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found_or_not_installed"))

    _write_install_info(install_info_path, install_info)
    return Resp.ok(
        {
            "success": True,
            "extensionId": extension_id,
            "extensionType": extension_type,
            "active": active,
        }
    )


# 更新插件
def update_extension(input: ExtensionInput.UpdateExtensionInput):
    # 复用安装流程：同 extensionId/type 会先删除旧目录再解压新版本并更新 install.json
    install_result = install_extension(input)
    data = install_result.get("data", {}) if isinstance(install_result, dict) else {}
    return Resp.ok(
        {
            "success": True,
            "updated": True,
            "extensionId": data.get("extensionId"),
            "extensionType": data.get("extensionType"),
            "versionId": data.get("versionId"),
            "version": data.get("version"),
            "installPath": data.get("installPath"),
        }
    )

from locales import t as i18n_t
"""
高级插件（Bespoke Plugin）服务

目录约定：
- 源码工程目录：  <workspace>/bespokePlugins/<id>/               (用户开发工程，通过 CLI 脚手架创建)
- 本地构建产物：  extensions/bespokePlugins/local/<id>/dist/    (build 后拷贝过来，供 host 加载)
- 远程已安装：    extensions/bespokePlugins/remote/<id>/dist/   (从服务器下载安装的产物)
- 本地索引：      extensions/bespokePlugins/bespokePlugins.json (已构建插件注册表)
- 安装索引：      extensions/bespokePlugins/install.json        (由 extensionInstallService 维护)
"""

import asyncio
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import threading
import time
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from d_types import Resp
from services import configService, fileService
from utils import fTime
from utils.extensionCatalog.buildExport import BuildExportError
from utils.extensionCatalog.exportDirStore import export_if_configured
from utils.extensionCatalog.releaseUrl import is_build_code
from utils.extensionCatalog.repoPageUrl import (
    GITEE_HOST,
    GITHUB_HOST,
    RepoPageUrlError,
    canonical_repo_page_url,
)
from utils.extensionCatalog.semver import parse_version

bespokePluginApp = APIRouter()


# ----------------------- Path helpers -----------------------


def _src_root() -> str:
    """源码工程根目录（用户工作区下 bespokePlugins/）"""
    path = configService.get_bespoke_plugins_path()
    os.makedirs(path, exist_ok=True)
    return path


def _src_dir(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_src_root(), plugin_id))


def _src_manifest_path(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_src_dir(plugin_id), "plugin.json"))


def _src_index_path() -> str:
    return os.path.normpath(os.path.join(_src_root(), "bespokePlugins.json"))


def _built_root() -> str:
    path = configService.get_extension_bespoke_plugins_path()
    os.makedirs(path, exist_ok=True)
    return path


def _built_local_dir(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_built_root(), "local", plugin_id))


def _built_remote_dir(plugin_id: str) -> str:
    return os.path.normpath(os.path.join(_built_root(), "remote", plugin_id))


def _built_index_path() -> str:
    return os.path.normpath(os.path.join(_built_root(), "bespokePlugins.json"))


def _install_index_path() -> str:
    return os.path.normpath(os.path.join(_built_root(), "install.json"))


# ----------------------- Backend packaging -----------------------


def _force_rmtree(path: str, retries: int = 5, delay: float = 0.2) -> bool:
    """Robust rmtree. Clears read-only bits and retries — on Windows, a just-terminated
    subprocess may keep its cwd directory transiently locked."""
    def _onerror(func, p, exc_info):
        try:
            os.chmod(p, stat.S_IWRITE)
            func(p)
        except Exception:
            pass

    for _ in range(max(1, retries)):
        if not os.path.exists(path):
            return True
        try:
            shutil.rmtree(path, onerror=_onerror)
        except Exception:
            pass
        if not os.path.exists(path):
            return True
        time.sleep(delay)
    return not os.path.exists(path)


def _copy_backend_filtered(src: str, dst: str) -> None:
    """Recursively copy a backend source tree, skipping cache/venv/vendor artifacts."""
    os.makedirs(dst, exist_ok=True)
    for name in os.listdir(src):
        if (
            name in ("__pycache__", "vendor", ".venv", ".deps_installed", ".deps_install_error")
            or name.endswith(".pyc")
        ):
            continue
        s = os.path.join(src, name)
        d = os.path.join(dst, name)
        if os.path.isdir(s):
            _copy_backend_filtered(s, d)
        else:
            try:
                shutil.copy2(s, d)
            except Exception:
                pass


def _locate_backend_source(dev_path: str) -> Optional[str]:
    """Locate the plugin project's backend/ directory.

    devPath normally points at <plugin_project>/dist, while backend/ lives at
    the plugin project root. Try the parent first, then devPath itself.
    """
    parent = os.path.dirname(dev_path.rstrip(os.sep + ("/" if os.sep != "/" else "")))
    for candidate in (os.path.join(parent, "backend"), os.path.join(dev_path, "backend")):
        if os.path.isdir(candidate):
            return candidate
    return None


def _read_project_manifest(dev_path: str) -> Optional[Dict[str, Any]]:
    """Read plugin.json directly from the plugin project (parent of devPath, then devPath).
    Returns None if not found or unreadable. Used so the build honors the user's latest
    backend config even if the FatNotes-stored manifest is out of sync."""
    if not dev_path:
        return None
    parent = os.path.dirname(dev_path.rstrip(os.sep + ("/" if os.sep != "/" else "")))
    for candidate in (os.path.join(parent, "plugin.json"), os.path.join(dev_path, "plugin.json")):
        if os.path.isfile(candidate):
            try:
                with open(candidate, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict):
                    return data
            except Exception:
                continue
    return None


def _plugin_has_backend(manifest: Optional[Dict[str, Any]], plugin_root: str = "") -> bool:
    """True when plugin.json enables backend, or packaged/project backend entry exists.

    ``plugin_root`` may be the install root, ``.../dist`` (devPath), or either;
    we also check the parent directory so project-root ``backend/`` is found when
    ``devPath`` points at ``dist/``.
    """
    if isinstance(manifest, dict) and bool((manifest.get("backend") or {}).get("enabled")):
        return True
    if not plugin_root:
        return False
    roots = [plugin_root]
    parent = os.path.dirname(plugin_root.rstrip("\\/"))
    if parent and parent != plugin_root:
        roots.append(parent)
    for root in roots:
        for rel in (
            os.path.join("dist", "backend", "main.py"),
            os.path.join("backend", "main.py"),
        ):
            if os.path.isfile(os.path.join(root, rel)):
                return True
    return False


def _merge_backend_into_package_manifest(
    registry_manifest: Dict[str, Any],
    project_manifest: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    """Keep catalog identity fields, but persist project's backend config into the package."""
    merged = dict(registry_manifest or {})
    src = project_manifest if isinstance(project_manifest, dict) else {}
    backend = src.get("backend")
    if isinstance(backend, dict) and backend:
        merged["backend"] = backend
    # Preserve build code so installed packages can be resolved by fat-* code
    code = _safe(src.get("code")) or _safe(merged.get("code"))
    if code:
        merged["code"] = code
    return merged


def _resolve_requirements_path(plugin_root: str, backend_src: str, req_rel: str) -> str:
    """Resolve requirements file path. req_rel is relative to plugin project root
    (e.g. 'backend/requirements.txt'). Fall back to <backend_src>/requirements.txt."""
    req_rel = _safe(req_rel) or "backend/requirements.txt"
    candidate = os.path.normpath(os.path.join(plugin_root, req_rel))
    if os.path.isfile(candidate):
        return candidate
    return os.path.normpath(os.path.join(backend_src, "requirements.txt"))


def _pack_backend_to_target(
    dev_path: str,
    target_dist: str,
    manifest: Dict[str, Any],
    logs: List[str],
) -> None:
    """Pack plugin backend into <target_dist>/backend based on plugin.json[backend].

    Mirrors `fn-ext pack-backend`:
    - Copies .py files from <plugin_project>/backend/ into <target_dist>/backend/
    - depsStrategy == 'vendor': pip install -r requirements.txt --target <backend>/vendor
    - depsStrategy == 'install': copy requirements.txt into <target_dist>/backend/
    """
    backend_conf = manifest.get("backend") or {}
    if not backend_conf.get("enabled"):
        logs.append("[backend] disabled in plugin.json; skip packing")
        return

    backend_src = _locate_backend_source(dev_path)
    if not backend_src:
        logs.append("[backend] backend/ directory not found; skip packing")
        return

    plugin_root = os.path.dirname(backend_src)
    target_backend = os.path.join(target_dist, "backend")
    if os.path.exists(target_backend):
        _force_rmtree(target_backend)
    os.makedirs(target_backend, exist_ok=True)

    logs.append(f"[backend] copy {backend_src} -> {target_backend}")
    _copy_backend_filtered(backend_src, target_backend)

    deps_strategy = _safe(backend_conf.get("depsStrategy")) or "vendor"
    req_path = _resolve_requirements_path(
        plugin_root, backend_src, backend_conf.get("requirements") or ""
    )

    if deps_strategy == "vendor":
        if not os.path.isfile(req_path):
            logs.append(f"[backend] depsStrategy=vendor; no requirements at {req_path}")
            return
        try:
            with open(req_path, "r", encoding="utf-8") as f:
                content = f.read()
        except Exception:
            content = ""
        has_deps = any(
            line.strip() and not line.strip().startswith("#")
            for line in content.splitlines()
        )
        if not has_deps:
            logs.append("[backend] requirements.txt has no dependencies; skip vendor install")
            return

        # Heavy deps (e.g. playwright ~40MB wheel) can exceed a short timeout on
        # slow links; honor backend.depsTimeoutSeconds like the runtime install
        # strategy (pluginBackendService._ensure_deps_installed) does.
        try:
            timeout_s = float(backend_conf.get("depsTimeoutSeconds") or 300)
        except (TypeError, ValueError):
            timeout_s = 300.0
        if timeout_s <= 0:
            timeout_s = 300.0

        vendor_dir = os.path.join(target_backend, "vendor")
        os.makedirs(vendor_dir, exist_ok=True)
        python_cmd = shutil.which("python") or shutil.which("python3") or sys.executable or "python"
        cmd = [
            python_cmd, "-m", "pip", "install",
            "-r", req_path,
            "--target", vendor_dir,
            "--no-compile",
            "--quiet",
        ]
        pip_index_url = _safe(backend_conf.get("pipIndexUrl"))
        if pip_index_url:
            cmd += ["-i", pip_index_url]
        extra_args = backend_conf.get("pipExtraArgs")
        if isinstance(extra_args, (list, tuple)):
            cmd += [str(a) for a in extra_args if str(a).strip()]

        logs.append(f"[backend] pip install -> {vendor_dir} (timeout {int(timeout_s)}s)")
        creation_flags = 0x08000000 if sys.platform == "win32" else 0  # CREATE_NO_WINDOW
        # pip decodes requirements.txt with the locale codec (GBK on zh-CN
        # Windows) unless UTF-8 mode is forced; non-ASCII comments in a
        # plugin's requirements.txt would crash pip with UnicodeDecodeError.
        pip_env = dict(os.environ)
        pip_env["PYTHONUTF8"] = "1"
        # Vendor deps are part of the shipped package: a failed/timed-out install
        # would silently produce a broken zip (empty vendor dir, no runtime
        # fallback for the vendor strategy), so fail the build loudly instead.
        try:
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=timeout_s,
                creationflags=creation_flags,
                env=pip_env,
            )
            if result.returncode != 0:
                raise HTTPException(
                    status_code=500,
                    detail=i18n_t(
                        "errors.pip_install_failed",
                        detail=(result.stderr or "").strip()[-800:],
                    ),
                )
            logs.append("[backend] vendor dependencies installed")
        except subprocess.TimeoutExpired:
            raise HTTPException(
                status_code=500,
                detail=i18n_t("errors.pip_install_timed_out", timeout=int(timeout_s)),
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=i18n_t("errors.pip_install_failed", detail=str(e)),
            )
    elif deps_strategy == "install":
        if os.path.isfile(req_path):
            try:
                shutil.copy2(req_path, os.path.join(target_backend, "requirements.txt"))
                logs.append("[backend] copied requirements.txt for host-side install")
            except Exception as e:
                logs.append(f"[backend] failed to copy requirements.txt: {e}")
        else:
            logs.append(f"[backend] depsStrategy=install; no requirements at {req_path}")
    else:
        logs.append(f"[backend] unknown depsStrategy '{deps_strategy}'; skip deps step")


# ----------------------- Utilities -----------------------


def _safe(v: Optional[str]) -> str:
    return str(v or "").strip()


def _require_build_code(raw: Optional[str]) -> str:
    code = _safe(raw)
    if not code:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_code_cannot_be_empty"))
    if not is_build_code(code):
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_code_invalid"))
    return code


def _resolve_min_version(raw: Optional[str]) -> str:
    """最小兼容版本。空值用当前 FatNotes 版本，并规范成 x.y.z。"""
    text = _safe(raw) or _safe(configService.get_app_version())
    parsed = parse_version(text)
    if parsed is None:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_min_version_invalid"))
    return f"{parsed[0]}.{parsed[1]}.{parsed[2]}"


def _engines_for(version: str) -> Dict[str, str]:
    return {"fat-notes": f">={version}"}


def _min_version_from_manifest(manifest: Dict[str, Any]) -> str:
    engines = manifest.get("engines") if isinstance(manifest, dict) else None
    raw = ""
    if isinstance(engines, dict):
        raw = _safe(engines.get("fat-notes"))
    elif isinstance(engines, str):
        raw = _safe(engines)
    matched = re.search(r"(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)", raw)
    if not matched:
        return ""
    parsed = parse_version(matched.group(0))
    if parsed is None:
        return ""
    return f"{parsed[0]}.{parsed[1]}.{parsed[2]}"


def _project_dir_from_dev_path(dev_path: str) -> str:
    """devPath 通常指向 dist，plugin.json / funcs.json 在项目根目录。

    构建后 dist 里也会有一份 plugin.json。优先选带 funcs.json 的目录，
    避免把名称写进 dist 而漏掉工程根目录。
    """
    if not dev_path:
        return ""
    normalized = dev_path.rstrip("\\/")
    parent = os.path.dirname(normalized)
    candidates = [folder for folder in (parent, normalized) if folder]
    for folder in candidates:
        if os.path.isfile(os.path.join(folder, "funcs.json")):
            return folder
    for folder in candidates:
        if os.path.isfile(os.path.join(folder, "plugin.json")):
            return folder
    return ""


def _write_engine_version(path: str, version: str) -> None:
    if not path or not os.path.isfile(path):
        return
    try:
        data = fileService.read_json_to_dict(path, True)
    except Exception:
        return
    if not isinstance(data, dict):
        return
    engines = data.get("engines")
    if not isinstance(engines, dict):
        engines = {}
    engines["fat-notes"] = f">={version}"
    data["engines"] = engines
    fileService.write_file(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def _repo_page_url(value: Optional[str], host: str) -> str:
    """空值表示不配置。非法地址直接拒绝，避免把任意链接写进卡片。"""
    try:
        return canonical_repo_page_url(value or "", host)
    except RepoPageUrlError:
        key = (
            "errors.plugin_github_url_invalid"
            if host == GITHUB_HOST
            else "errors.plugin_gitee_url_invalid"
        )
        raise HTTPException(status_code=400, detail=i18n_t(key))


def _write_repo_page_fields(
    data: Dict[str, Any],
    github_url: str,
    gitee_url: str,
    *,
    replace: bool,
) -> None:
    """replace 为真时，空地址会删掉已有字段。新建时只写入填了的地址。"""
    for key, value in (("githubUrl", github_url), ("giteeUrl", gitee_url)):
        if value:
            data[key] = value
        elif replace:
            data.pop(key, None)


def _read_project_funcs(dev_path: str) -> Dict[str, Any]:
    folder = _project_dir_from_dev_path(dev_path)
    if not folder:
        return {}
    return _read_json_dict(os.path.join(folder, "funcs.json"))


def _stored_repo_page(key: str, host: str, sources: List[Dict[str, Any]]) -> Optional[str]:
    """按来源顺序取第一次出现的地址。None 表示这份配置从未写过该字段。"""
    for source in sources:
        if key not in source:
            continue
        try:
            return canonical_repo_page_url(source.get(key) or "", host)
        except RepoPageUrlError:
            return ""
    return None


def local_repo_page_overrides() -> Dict[str, Dict[str, str]]:
    """作者在自定义插件里保存过的仓库主页。

    键存在且为空表示作者明确留空，高级插件卡片不再沿用目录里的旧地址。
    两个字段都没写过的插件不出现在结果里。
    """
    result: Dict[str, Dict[str, str]] = {}
    for item in _read_json_list(_src_index_path()):
        plugin_id = _safe(str(item.get("id") or ""))
        if not plugin_id:
            continue
        manifest = _read_manifest(plugin_id)
        dev_path = _safe(item.get("devPath")) or _safe(manifest.get("devPath"))
        sources = [item, manifest, _read_project_funcs(dev_path)]
        github_url = _stored_repo_page("githubUrl", GITHUB_HOST, sources)
        gitee_url = _stored_repo_page("giteeUrl", GITEE_HOST, sources)
        pages: Dict[str, str] = {}
        if github_url is not None:
            pages["githubUrl"] = github_url
        if gitee_url is not None:
            pages["giteeUrl"] = gitee_url
        if pages:
            result[plugin_id] = pages
    return result


def _sync_project_config(
    dev_path: str,
    *,
    name: str,
    code: str,
    description: str,
    icon: str,
    min_version: str,
    github_url: str = "",
    gitee_url: str = "",
    replace_repo_urls: bool = True,
) -> None:
    """把编辑表单里的配置写回工程 funcs.json。plugin.json 仍只更新兼容版本。"""
    folder = _project_dir_from_dev_path(dev_path)
    if not folder:
        return
    _write_engine_version(os.path.join(folder, "plugin.json"), min_version)
    funcs_path = os.path.join(folder, "funcs.json")
    if not os.path.isfile(funcs_path):
        return
    try:
        data = fileService.read_json_to_dict(funcs_path, True)
    except Exception:
        return
    if not isinstance(data, dict):
        return
    data["name"] = name
    data["code"] = code
    data["description"] = description or ""
    data["icon"] = icon or ""
    _write_repo_page_fields(
        data,
        github_url,
        gitee_url,
        replace=replace_repo_urls,
    )
    engines = data.get("engines")
    if not isinstance(engines, dict):
        engines = {}
    engines["fat-notes"] = f">={min_version}"
    data["engines"] = engines
    fileService.write_file(funcs_path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def _read_json_list(path: str) -> List[Dict[str, Any]]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return []
    except Exception:
        return []
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    return []


def _write_json_list(path: str, items: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, items)


def _as_sort_order(value: Any) -> Optional[int]:
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    return value


def _legacy_time_key(item: Dict[str, Any]) -> str:
    return str(item.get("lastUpdatedTime") or item.get("createTime") or "")


def _next_sort_order(items: List[Dict[str, Any]]) -> int:
    orders = [order for order in (_as_sort_order(it.get("sortOrder")) for it in items) if order is not None]
    if not orders:
        return 0
    return max(orders) + 1


def _ensure_sort_order(items: List[Dict[str, Any]]) -> bool:
    """Freeze a manual order onto the source index.

    Legacy lists have no sortOrder and were displayed by update time. The first
    read assigns that order once so the page does not jump, then later reads
    follow sortOrder only.
    """
    missing = [it for it in items if _as_sort_order(it.get("sortOrder")) is None]
    if not missing:
        items.sort(
            key=lambda it: (
                _as_sort_order(it.get("sortOrder")) or 0,
                _safe(str(it.get("id") or "")),
            )
        )
        return False
    if len(missing) == len(items):
        items.sort(key=_legacy_time_key, reverse=True)
        for index, it in enumerate(items):
            it["sortOrder"] = index
        return True
    owned = [it for it in items if _as_sort_order(it.get("sortOrder")) is not None]
    missing.sort(key=_legacy_time_key, reverse=True)
    start = _next_sort_order(owned)
    for offset, it in enumerate(missing):
        it["sortOrder"] = start + offset
    items.sort(
        key=lambda it: (
            _as_sort_order(it.get("sortOrder")) or 0,
            _safe(str(it.get("id") or "")),
        )
    )
    return True


def _read_json_dict(path: str) -> Dict[str, Any]:
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def _write_json_dict(path: str, data: Dict[str, Any]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fileService.write_json(path, data or {})


def _read_manifest(plugin_id: str) -> Dict[str, Any]:
    manifest_path = _src_manifest_path(plugin_id)
    try:
        data = fileService.read_json_to_dict(manifest_path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def _write_manifest(plugin_id: str, manifest: Dict[str, Any]) -> None:
    manifest_path = _src_manifest_path(plugin_id)
    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    fileService.write_json(manifest_path, manifest)


# ----------------------- Runtime Config -----------------------

# Serialize read-modify-write of confs/bespokePlugins.json across hostCall requests. - AgentCode
_runtime_conf_lock = threading.RLock()


def _runtime_conf_path() -> str:
    return configService.get_bespoke_plugins_conf_path()


def _read_runtime_conf_all() -> Dict[str, Any]:
    return _read_json_dict(_runtime_conf_path())


def _write_runtime_conf_all(conf: Dict[str, Any]) -> None:
    _write_json_dict(_runtime_conf_path(), conf)


def get_bespoke_plugin_conf(plugin_id: str) -> Dict[str, Any]:
    pid = _safe(plugin_id)
    if not pid:
        return {}
    with _runtime_conf_lock:
        all_conf = _read_runtime_conf_all()
        data = all_conf.get(pid)
        return data if isinstance(data, dict) else {}


def set_bespoke_plugin_conf(
    plugin_id: str,
    conf: Optional[Dict[str, Any]],
    merge: bool = True,
) -> Dict[str, Any]:
    pid = _safe(plugin_id)
    if not pid:
        return {}
    incoming = conf if isinstance(conf, dict) else {}
    with _runtime_conf_lock:
        all_conf = _read_runtime_conf_all()
        if merge:
            base = all_conf.get(pid)
            # Top-level shallow merge: callers replace whole keys (e.g. weight/timescale). - AgentCode
            merged: Dict[str, Any] = dict(base) if isinstance(base, dict) else {}
            merged.update(incoming)
            all_conf[pid] = merged
        else:
            all_conf[pid] = dict(incoming)
        _write_runtime_conf_all(all_conf)
        result = all_conf.get(pid)
        return result if isinstance(result, dict) else {}


def remove_bespoke_plugin_conf(plugin_id: str) -> None:
    pid = _safe(plugin_id)
    if not pid:
        return
    with _runtime_conf_lock:
        all_conf = _read_runtime_conf_all()
        if pid in all_conf:
            all_conf.pop(pid, None)
            _write_runtime_conf_all(all_conf)


# ----------------------- Scaffold generator -----------------------

# 最小可运行的插件工程模板。真实生产环境下通过 fat-notes-extension-cli 创建；
# 为保证"无 CLI 也可跑通"，后端也内置一份骨架生成逻辑。


def _write_text(path: str, content: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def _scaffold_project(
    plugin_id: str,
    name: str,
    description: str,
    icon: Optional[str],
    dev_path: Optional[str] = None,
    dev_mode: bool = False,
    mf_name: Optional[str] = None,
    code: str = "",
    min_version: str = "",
) -> Dict[str, Any]:
    now = fTime.now()
    src_dir = _src_dir(plugin_id)
    safe_mf_name = _safe(mf_name) or ("plugin_" + plugin_id.replace("-", "_"))

    manifest: Dict[str, Any] = {
        "id": plugin_id,
        "name": name,
        "code": code,
        "displayName": name,
        "description": description or "",
        "icon": icon or "",
        "version": "0.0.1",
        "engines": _engines_for(min_version or _resolve_min_version(None)),
        "mfName": safe_mf_name,
        "main": "dist/remoteEntry.js",
        "exposeKey": "./plugin",
        "activationEvents": ["onStartup"],
        "contributes": {
            "activityBar": [],
            "primarySidebarViews": [],
            "secondarySidebarTabs": [],
            "panelTabs": [],
            "footerItems": [],
            "routes": [],
            "widgetTypes": [],
            "blockTypes": [],
            "commands": [],
            "menus": {},
        },
        "devMode": bool(dev_mode),
        "devPath": _normalize_dev_path(dev_path),
        "createTime": now,
        "lastUpdatedTime": now,
    }
    _write_manifest(plugin_id, manifest)

    # package.json for development
    pkg = {
        "name": f"bespoke-plugin-{plugin_id[:8]}",
        "private": True,
        "version": "0.0.1",
        "scripts": {
            "build": "fat-notes-plugin build",
            "dev": "fat-notes-plugin dev",
        },
        "devDependencies": {
            "fat-notes-extension-cli": "^0.0.1",
        },
    }
    _write_text(os.path.join(src_dir, "package.json"), json.dumps(pkg, indent=2, ensure_ascii=False))

    # minimal src/index.tsx activate stub
    index_tsx = (
        "import * as React from 'react'\n"
        "import type { FatNotesPluginSDK, Disposable } from 'fat-notes-sdk'\n"
        "\n"
        "const disposables: Disposable[] = []\n"
        "\n"
        "export async function activate(sdk: FatNotesPluginSDK) {\n"
        "  disposables.push(\n"
        "    sdk.contributions.registerSidebarView('primary', {\n"
        "      id: 'hello.view',\n"
        "      title: 'Hello',\n"
        f"      render: () => React.createElement('div', null, 'Hello from {name}!')\n"
        "    })\n"
        "  )\n"
        "}\n"
        "\n"
        "export function deactivate() {\n"
        "  disposables.forEach(d => d.dispose())\n"
        "  disposables.length = 0\n"
        "}\n"
    )
    _write_text(os.path.join(src_dir, "src", "index.tsx"), index_tsx)

    # README
    readme = (
        f"# {name}\n\n{description or ''}\n\n"
        "## Development\n\n"
        "```\nnpm install\nnpm run dev\n```\n\n"
        "## Build\n\n"
        "```\nnpm run build\n```\n"
    )
    _write_text(os.path.join(src_dir, "README.md"), readme)

    return manifest


# ----------------------- Inputs -----------------------


class CreateBespokePluginInput(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    icon: Optional[str] = None
    devPath: Optional[str] = None
    devMode: Optional[bool] = False
    minVersion: Optional[str] = None
    githubUrl: Optional[str] = None
    giteeUrl: Optional[str] = None


class UpdateBespokePluginInput(BaseModel):
    id: str
    name: str
    code: str
    description: Optional[str] = None
    icon: Optional[str] = None
    minVersion: Optional[str] = None
    githubUrl: Optional[str] = None
    giteeUrl: Optional[str] = None


class DeleteBespokePluginInput(BaseModel):
    id: str


class ReorderBespokePluginsInput(BaseModel):
    ids: List[str] = []


class BuildBespokePluginInput(BaseModel):
    pluginId: str
    # 允许前端传入要执行的命令（默认 npm run build）
    useCli: Optional[bool] = True


class ToggleBespokePluginActiveInput(BaseModel):
    pluginId: str
    active: bool


class UpdateBespokePluginDevInput(BaseModel):
    pluginId: str
    devMode: Optional[bool] = None
    devPath: Optional[str] = None


class SetBespokePluginConfigInput(BaseModel):
    pluginId: str
    config: Optional[Dict[str, Any]] = None
    merge: Optional[bool] = True


class SetBespokePluginBoardConfigInput(BaseModel):
    pluginId: str
    uniqueKey: str
    config: Optional[Dict[str, Any]] = None
    merge: Optional[bool] = True


class SetBespokePluginBoardDependenciesInput(BaseModel):
    pluginId: str
    uniqueKey: str
    dependencies: Optional[List[Dict[str, Any]]] = None
    merge: Optional[bool] = True


# ----------------------- Dev helpers -----------------------


def _normalize_dev_path(dev_path: Optional[str]) -> str:
    v = _safe(dev_path)
    if not v:
        return ""
    try:
        return os.path.normpath(v)
    except Exception:
        return v


_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


def _read_manifest_from_dev_path(dev_path: str) -> Dict[str, Any]:
    """Locate and read the plugin's own ``plugin.json`` for a given dev directory.

    The user typically points ``devPath`` at the plugin project's ``dist/``
    folder (that's where ``remoteEntry.js`` lives), while ``plugin.json`` is
    at the project root. We look in ``dev_path`` first, then its parent.
    Returns an empty dict when nothing usable is found.
    """
    if not dev_path:
        return {}
    candidates = [
        os.path.join(dev_path, "plugin.json"),
        os.path.join(os.path.dirname(dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))), "plugin.json"),
    ]
    for p in candidates:
        try:
            if not os.path.isfile(p):
                continue
            data = fileService.read_json_to_dict(p, True)
            if isinstance(data, dict):
                return data
        except Exception:
            continue
    return {}


def _extract_id_and_mf(manifest: Dict[str, Any]) -> Dict[str, str]:
    """Extract a plugin id and the matching MF name from an existing manifest.

    - ``id`` must be a UUID v4; anything else is rejected so we fall back to
      generating a fresh UUID (old slug-style ids would never match the
      host-expected ``plugin_<uuid_underscored>`` and would break loading).
    - ``mfName`` is preferred from the manifest; otherwise derived from id.
    """
    if not isinstance(manifest, dict):
        return {}
    pid = _safe(manifest.get("id"))
    if not pid or not _UUID_RE.match(pid):
        return {}
    mf = _safe(manifest.get("mfName")) or _safe(manifest.get("container"))
    if not mf:
        mf = "plugin_" + pid.replace("-", "_")
    return {"id": pid, "mfName": mf}


def _dev_plugin_version_ns(dev_path: str) -> int:
    """Compute a cache-busting version for a dev plugin.

    Returns the maximum ``mtime_ns`` across:
      * all files under ``dev_path`` (the plugin's dist folder, where
        ``remoteEntry.js`` lives), and
      * all files under the sibling ``backend/`` folder (if present).

    This ensures the module-federation ``refreshKey`` (injected as ``?t=``
    on the remote entry URL) changes whenever **either** the frontend dist
    **or** the plugin backend source files change, triggering an automatic
    hot-reload of the plugin in dev mode.
    """
    if not dev_path:
        return 0
    roots: List[str] = []
    try:
        if os.path.isdir(dev_path):
            roots.append(dev_path)
        parent = os.path.dirname(
            dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))
        )
        backend_dir = os.path.join(parent, "backend")
        if os.path.isdir(backend_dir):
            roots.append(backend_dir)
    except Exception:
        return 0

    # Dirs we never want to walk (generated / cache / vendored deps).
    skip_dirs = {"__pycache__", "node_modules", "vendor", ".git"}
    max_mtime = 0
    for root in roots:
        try:
            for dirpath, dirnames, filenames in os.walk(root):
                dirnames[:] = [d for d in dirnames if d not in skip_dirs]
                for fn in filenames:
                    try:
                        st = os.stat(os.path.join(dirpath, fn))
                        m = int(
                            getattr(
                                st,
                                "st_mtime_ns",
                                int(st.st_mtime * 1_000_000_000),
                            )
                        )
                        if m > max_mtime:
                            max_mtime = m
                    except Exception:
                        continue
        except Exception:
            continue
    return max_mtime


# Backward-compat alias (older callers may still reference the old name).
_dev_remote_entry_mtime_ns = _dev_plugin_version_ns


def get_dev_path(plugin_id: str) -> Dict[str, Any]:
    """Return dict with {devMode, devPath} for a plugin or empty fields.

    Resolution order mirrors list_active_bespoke_plugins(): the src index
    (bespokePlugins.json) takes precedence and the manifest is a fallback.
    This keeps the static-file route in sync with the plugin listing so the
    dev remoteEntry.js can always be served when the listing says it is
    active.
    """
    pid = _safe(plugin_id)
    if not pid:
        return {"devMode": False, "devPath": ""}
    manifest = _read_manifest(pid)
    manifest_dict = manifest if isinstance(manifest, dict) else {}
    dev_mode = bool(manifest_dict.get("devMode"))
    dev_path = _safe(manifest_dict.get("devPath"))
    # Prefer src-index entry over the manifest when available.
    try:
        src_items = _read_json_list(_src_index_path())
        for it in src_items:
            if _safe(str(it.get("id") or "")) != pid:
                continue
            if "devMode" in it:
                dev_mode = bool(it.get("devMode"))
            if "devPath" in it:
                dev_path = _normalize_dev_path(it.get("devPath"))
            break
    except Exception:
        pass
    return {"devMode": dev_mode, "devPath": dev_path}


# ----------------------- Board confs path -----------------------


def _safe_board_key(unique_key: Optional[str]) -> str:
    key = _safe(unique_key)
    if not key:
        return ""
    # Keep folder names filesystem-safe and stable across OS.
    return re.sub(r"[^a-zA-Z0-9._-]", "_", key)


def _get_bespoke_plugin_project_root(plugin_id: str) -> str:
    """Resolve plugin project root for bespoke plugin boards persistence.

    Priority:
    1) devPath (if points to project root or dist/)
    2) source workspace plugin dir (`<workspace>/bespokePlugins/<id>`)
    """
    pid = _safe(plugin_id)
    info = get_dev_path(pid)
    dev_path = _normalize_dev_path(info.get("devPath"))
    if dev_path and os.path.isdir(dev_path):
        if os.path.isfile(os.path.join(dev_path, "plugin.json")):
            return dev_path
        parent = os.path.dirname(
            dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))
        )
        if parent and os.path.isfile(os.path.join(parent, "plugin.json")):
            return parent
    return _src_dir(pid)


def _get_bespoke_plugin_board_dir(plugin_id: str, unique_key: str) -> str:
    root = _get_bespoke_plugin_project_root(plugin_id)
    key = _safe_board_key(unique_key)
    return os.path.normpath(os.path.join(root, "confs", "boards", key))


def _get_bespoke_plugin_board_conf_path(plugin_id: str, unique_key: str) -> str:
    return os.path.normpath(
        os.path.join(_get_bespoke_plugin_board_dir(plugin_id, unique_key), "file.json")
    )


def _get_bespoke_plugin_board_dependencies_path(plugin_id: str, unique_key: str) -> str:
    return os.path.normpath(
        os.path.join(
            _get_bespoke_plugin_board_dir(plugin_id, unique_key), "dependencies.json"
        )
    )


def is_bespoke_plugin(plugin_id: str) -> bool:
    pid = _safe(plugin_id)
    if not pid:
        return False
    if _read_manifest(pid):
        return True
    return any(
        os.path.isdir(path)
        for path in (_src_dir(pid), _built_local_dir(pid), _built_remote_dir(pid))
    )


def get_bespoke_plugin_board_file_path(plugin_id: str, unique_key: str) -> str:
    return _get_bespoke_plugin_board_conf_path(plugin_id, unique_key)


def get_bespoke_plugin_board_dependencies_file_path(
    plugin_id: str, unique_key: str
) -> str:
    return _get_bespoke_plugin_board_dependencies_path(plugin_id, unique_key)


def get_bespoke_plugin_board_conf(plugin_id: str, unique_key: str) -> Dict[str, Any]:
    key = _safe_board_key(unique_key)
    if not key:
        return {}
    return _read_json_dict(_get_bespoke_plugin_board_conf_path(plugin_id, key))


def set_bespoke_plugin_board_conf(
    plugin_id: str,
    unique_key: str,
    conf: Optional[Dict[str, Any]],
    merge: bool = True,
) -> Dict[str, Any]:
    key = _safe_board_key(unique_key)
    if not key:
        return {}
    incoming = conf if isinstance(conf, dict) else {}
    path = _get_bespoke_plugin_board_conf_path(plugin_id, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if merge:
        base = _read_json_dict(path)
        merged: Dict[str, Any] = dict(base) if isinstance(base, dict) else {}
        merged.update(incoming)
        fileService.write_json(path, merged)
        return merged
    data = dict(incoming)
    fileService.write_json(path, data)
    return data


def get_bespoke_plugin_board_dependencies(
    plugin_id: str, unique_key: str
) -> List[Dict[str, Any]]:
    key = _safe_board_key(unique_key)
    if not key:
        return []
    items = _read_json_list(_get_bespoke_plugin_board_dependencies_path(plugin_id, key))
    return [it for it in items if isinstance(it, dict)]


def set_bespoke_plugin_board_dependencies(
    plugin_id: str,
    unique_key: str,
    dependencies: Optional[List[Dict[str, Any]]],
    merge: bool = True,
) -> List[Dict[str, Any]]:
    key = _safe_board_key(unique_key)
    if not key:
        return []
    incoming = [
        dict(it)
        for it in (dependencies or [])
        if isinstance(it, dict) and _safe(it.get("id")) and _safe(it.get("type"))
    ]
    path = _get_bespoke_plugin_board_dependencies_path(plugin_id, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not merge:
        fileService.write_json_to_file(path, incoming)
        return incoming
    base = _read_json_list(path)
    merged_map: Dict[str, Dict[str, Any]] = {}
    for item in base:
        if not isinstance(item, dict):
            continue
        dep_id = _safe(item.get("id"))
        dep_type = _safe(item.get("type"))
        if not dep_id or not dep_type:
            continue
        merged_map[f"{dep_id}:{dep_type}"] = dict(item)
    for item in incoming:
        dep_id = _safe(item.get("id"))
        dep_type = _safe(item.get("type"))
        dep_ver = _safe(item.get("version"))
        if not dep_ver:
            item.pop("version", None)
        merged_map[f"{dep_id}:{dep_type}"] = {
            **merged_map.get(f"{dep_id}:{dep_type}", {}),
            **item,
        }
    merged = list(merged_map.values())
    fileService.write_json(path, merged)
    return merged


# ----------------------- Endpoints -----------------------


@bespokePluginApp.get("/listBespokePlugins")
async def list_bespoke_plugins():
    """列出源码工程中的所有高级插件（开发视角）"""
    index_path = _src_index_path()
    items = _read_json_list(index_path)
    if _ensure_sort_order(items):
        _write_json_list(index_path, items)
    # Build a quick lookup of built items so we can surface active/buildTime
    # alongside the source-list view used by the customization page.
    built_items = _read_json_list(_built_index_path())
    built_by_id: Dict[str, Dict[str, Any]] = {}
    for b in built_items:
        bid = _safe(str(b.get("id") or ""))
        if bid:
            built_by_id[bid] = b
    # Ensure devMode/devPath fields are surfaced from manifest when missing in index.
    for it in items:
        pid = _safe(str(it.get("id") or ""))
        if not pid:
            continue
        if (
            "devMode" not in it
            or "devPath" not in it
            or not _safe(it.get("code"))
            or not _safe(it.get("minVersion"))
        ):
            m = _read_manifest(pid)
            if isinstance(m, dict):
                it.setdefault("devMode", bool(m.get("devMode")))
                it.setdefault("devPath", _safe(m.get("devPath")))
                if not _safe(it.get("code")):
                    it["code"] = _safe(m.get("code"))
                if not _safe(it.get("minVersion")):
                    it["minVersion"] = _min_version_from_manifest(m)
        it["code"] = _safe(it.get("code"))
        it["minVersion"] = _safe(it.get("minVersion"))
        # Surface build/active info from the built index so the UI can show
        # the switch state, version, and last build time. A source entry with
        # no version used to keep the card on "not built" after a successful build.
        built = built_by_id.get(pid)
        if built is not None:
            it["active"] = bool(built.get("active"))
            it["isBuilt"] = True
            if built.get("buildTime"):
                it["lastBuildTime"] = built.get("buildTime")
            built_ver = _safe(built.get("version"))
            manifest_obj = built.get("manifest")
            if not built_ver and isinstance(manifest_obj, dict):
                built_ver = _safe(manifest_obj.get("version"))
            if built_ver:
                it["version"] = built_ver
        else:
            it.setdefault("active", False)
            it["isBuilt"] = False
    repo_pages = local_repo_page_overrides()
    for it in items:
        pid = _safe(str(it.get("id") or ""))
        pages = repo_pages.get(pid) or {}
        it["githubUrl"] = pages.get("githubUrl") or ""
        it["giteeUrl"] = pages.get("giteeUrl") or ""
    return Resp.ok(items)


@bespokePluginApp.post("/reorderBespokePlugins")
async def reorder_bespoke_plugins(input: ReorderBespokePluginsInput):
    """按传入的 id 顺序重写源码索引，未出现的插件保持原相对顺序并排在后面。"""
    index_path = _src_index_path()
    items = _read_json_list(index_path)
    by_id: Dict[str, Dict[str, Any]] = {}
    for it in items:
        pid = _safe(str(it.get("id") or ""))
        if pid and pid not in by_id:
            by_id[pid] = it
    ordered: List[Dict[str, Any]] = []
    seen = set()
    for raw_id in input.ids or []:
        pid = _safe(str(raw_id))
        if pid in by_id and pid not in seen:
            ordered.append(by_id[pid])
            seen.add(pid)
    for it in items:
        pid = _safe(str(it.get("id") or ""))
        if pid not in seen:
            ordered.append(it)
            if pid:
                seen.add(pid)
    for index, it in enumerate(ordered):
        it["sortOrder"] = index
    _write_json_list(index_path, ordered)
    return Resp.ok({"ids": [_safe(str(it.get("id") or "")) for it in ordered]})


@bespokePluginApp.get("/getBespokePlugin/{plugin_id}")
async def get_bespoke_plugin(plugin_id: str):
    pid = _safe(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    detail = _read_manifest(pid)
    if not detail:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))
    detail["id"] = pid
    return Resp.ok(detail)


@bespokePluginApp.post("/createBespokePlugin")
async def create_bespoke_plugin(input: CreateBespokePluginInput):
    name = _safe(input.name)
    code = _require_build_code(input.code)
    description = _safe(input.description)
    icon = _safe(input.icon) or None
    dev_path = _normalize_dev_path(input.devPath)
    dev_mode = bool(input.devMode) and bool(dev_path)
    min_version = _resolve_min_version(input.minVersion)
    github_url = _repo_page_url(input.githubUrl, GITHUB_HOST)
    gitee_url = _repo_page_url(input.giteeUrl, GITEE_HOST)
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_name_cannot_be_empty"))
    if dev_path and not os.path.isdir(dev_path):
        raise HTTPException(status_code=400, detail=i18n_t("errors.development_directory_is_invalid_or_does_not_exi"))

    # If the user points us at an existing plugin project (created via the
    # scaffold CLI), reuse its id + mfName from plugin.json. This is what
    # keeps the Module Federation name on both ends aligned — otherwise the
    # host expects `plugin_<uuid_underscored>` while the plugin's build
    # exposes its own slug-based global and MF fails with
    # "remoteEntryExports is undefined".
    existing_manifest: Dict[str, Any] = {}
    existing: Dict[str, str] = {}
    if dev_path:
        existing_manifest = _read_manifest_from_dev_path(dev_path)
        existing = _extract_id_and_mf(existing_manifest)

    if existing.get("id"):
        plugin_id = existing["id"]
        mf_name = existing["mfName"]
    else:
        plugin_id = str(uuid.uuid4())
        mf_name = "plugin_" + plugin_id.replace("-", "_")

    src_dir = _src_dir(plugin_id)
    if os.path.exists(src_dir):
        raise HTTPException(status_code=409, detail=i18n_t("errors.plugin_directory_already_exists"))

    try:
        os.makedirs(src_dir, exist_ok=True)
        manifest = _scaffold_project(
            plugin_id,
            name,
            description,
            icon,
            dev_path,
            dev_mode,
            mf_name=mf_name,
            code=code,
            min_version=min_version,
        )
        if github_url:
            manifest["githubUrl"] = github_url
        if gitee_url:
            manifest["giteeUrl"] = gitee_url
        if github_url or gitee_url:
            _write_manifest(plugin_id, manifest)
        if dev_path:
            _sync_project_config(
                dev_path,
                name=name,
                code=code,
                description=description,
                icon=icon or "",
                min_version=min_version,
                github_url=github_url,
                gitee_url=gitee_url,
                replace_repo_urls=False,
            )

        index_path = _src_index_path()
        items = _read_json_list(index_path)
        _ensure_sort_order(items)
        new_item = {
            "id": plugin_id,
            "name": name,
            "code": code,
            "description": description or None,
            "icon": icon,
            "version": manifest.get("version") or "0.0.1",
            "devMode": dev_mode,
            "devPath": dev_path,
            "minVersion": min_version,
            "createTime": manifest.get("createTime"),
            "lastUpdatedTime": manifest.get("lastUpdatedTime"),
            "sortOrder": _next_sort_order(items),
        }
        if github_url:
            new_item["githubUrl"] = github_url
        if gitee_url:
            new_item["giteeUrl"] = gitee_url
        items.append(new_item)
        _write_json_list(index_path, items)
        return Resp.ok(new_item)
    except HTTPException:
        raise
    except Exception as e:
        try:
            fileService.remove(src_dir, True)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_create_bespoke_plugin", detail=e))


@bespokePluginApp.post("/updateBespokePlugin")
async def update_bespoke_plugin(input: UpdateBespokePluginInput):
    pid = _safe(input.id)
    name = _safe(input.name)
    code = _require_build_code(input.code)
    description = _safe(input.description)
    icon = _safe(input.icon) or None
    min_version = _resolve_min_version(input.minVersion)
    github_url = _repo_page_url(input.githubUrl, GITHUB_HOST)
    gitee_url = _repo_page_url(input.giteeUrl, GITEE_HOST)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_name_cannot_be_empty"))

    manifest = _read_manifest(pid)
    if not manifest:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))

    now = fTime.now()
    manifest["id"] = pid
    manifest["name"] = name
    manifest["code"] = code
    manifest["displayName"] = name
    manifest["description"] = description or ""
    manifest["icon"] = icon or ""
    manifest["githubUrl"] = github_url
    manifest["giteeUrl"] = gitee_url
    manifest["engines"] = _engines_for(min_version)
    manifest["lastUpdatedTime"] = now
    _write_manifest(pid, manifest)
    _sync_project_config(
        _safe(get_dev_path(pid).get("devPath")),
        name=name,
        code=code,
        description=description,
        icon=icon or "",
        min_version=min_version,
        github_url=github_url,
        gitee_url=gitee_url,
    )

    index_path = _src_index_path()
    items = _read_json_list(index_path)
    updated = False
    for it in items:
        if _safe(str(it.get("id") or "")) == pid:
            it["name"] = name
            it["code"] = code
            it["description"] = description or None
            it["icon"] = icon
            it["minVersion"] = min_version
            it["githubUrl"] = github_url
            it["giteeUrl"] = gitee_url
            it["lastUpdatedTime"] = now
            updated = True
            break
    if not updated:
        _ensure_sort_order(items)
        items.append(
            {
                "id": pid,
                "name": name,
                "code": code,
                "description": description or None,
                "icon": icon,
                "version": manifest.get("version") or "0.0.1",
                "minVersion": min_version,
                "githubUrl": github_url,
                "giteeUrl": gitee_url,
                "createTime": manifest.get("createTime") or now,
                "lastUpdatedTime": now,
                "sortOrder": _next_sort_order(items),
            }
        )
    _write_json_list(index_path, items)
    return Resp.ok(manifest)


@bespokePluginApp.post("/deleteBespokePlugin")
async def delete_bespoke_plugin(input: DeleteBespokePluginInput):
    pid = _safe(input.id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))

    # Remove from source index
    index_path = _src_index_path()
    items = _read_json_list(index_path)
    remained = [it for it in items if _safe(str(it.get("id") or "")) != pid]
    if len(remained) == len(items):
        # not in index but still try remove directory
        pass
    _write_json_list(index_path, remained)

    # Remove source dir
    src_dir = _src_dir(pid)
    if os.path.exists(src_dir):
        try:
            fileService.remove(src_dir, True)
        except Exception:
            raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_delete_the_plugin_source_directory"))

    # Remove built local dir
    built_dir = _built_local_dir(pid)
    if os.path.exists(built_dir):
        try:
            fileService.remove(built_dir, True)
        except Exception:
            pass

    # Remove from built index
    built_index_path = _built_index_path()
    built_items = _read_json_list(built_index_path)
    next_built = [it for it in built_items if _safe(str(it.get("id") or "")) != pid]
    if len(next_built) != len(built_items):
        _write_json_list(built_index_path, next_built)

    # Remove runtime config
    remove_bespoke_plugin_conf(pid)

    return Resp.ok({"id": pid})


def _build_bespoke_plugin_sync(input: BuildBespokePluginInput):
    """同步构建主体：rmtree/copytree/pip install/zip 全是阻塞操作，
    在线程池里执行以免冻结事件循环（pip 装 vendor 依赖可达数十秒）。"""
    pid = _safe(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))

    src_dir = _src_dir(pid)
    if not os.path.exists(src_dir):
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_source_not_found"))

    manifest = _read_manifest(pid)
    if not manifest:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_manifest_not_found"))
    build_code = _require_build_code(manifest.get("code"))

    # Stop any running plugin backend subprocess before rebuilding.
    # On Windows the subprocess's cwd (= <target_dist>/backend) locks the directory,
    # preventing rmtree/overwrite. Also, the running process caches the old main.py
    # in memory, so without a stop the next invocation would still run stale code.
    early_logs: List[str] = []
    try:
        from services.extensionService.pluginBackendService import stop_plugin_backend
        stop_plugin_backend(pid)
        # Give Windows a brief moment to release the cwd / file handles.
        time.sleep(0.3)
    except Exception as e:
        early_logs.append(f"[backend] stop previous subprocess failed: {e}")

    # 构建策略：直接使用开发模式指定的目录作为构建产物。
    # 用户在自己的工程里已执行 `fat-notes-plugin build` 生成 dist，
    # 这里只需将其拷贝到 extensions/bespokePlugins/local/<id>/dist/。
    dev_info = get_dev_path(pid)
    dev_path = _safe(dev_info.get("devPath"))
    build_logs: List[str] = []
    if early_logs:
        build_logs.extend(early_logs)

    if not dev_path:
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.no_development_directory_is_set_choose_a_local_d"),
        )
    if not os.path.isdir(dev_path):
        raise HTTPException(
            status_code=400,
            detail=i18n_t("errors.development_directory_not_found", detail=dev_path),
        )

    remote_entry = os.path.join(dev_path, "remoteEntry.js")
    if not os.path.exists(remote_entry):
        raise HTTPException(
            status_code=500,
            detail=(
                i18n_t("errors.remoteentry_js_was_not_found_in_the_development", detail=dev_path)
            ),
        )

    src_dist = dev_path

    # 将最新的 manifest 同步回插件工程 dist 下，方便 host 读取
    try:
        shutil.copy2(_src_manifest_path(pid), os.path.join(src_dist, "plugin.json"))
    except Exception:
        pass

    # Copy dist/ into extensions/bespokePlugins/local/<id>/dist/
    target_local_dir = _built_local_dir(pid)
    target_dist = os.path.normpath(os.path.join(target_local_dir, "dist"))
    os.makedirs(target_local_dir, exist_ok=True)
    if os.path.exists(target_dist):
        _force_rmtree(target_dist)
    try:
        # dirs_exist_ok=True is a safety net: if Windows still held a lock and
        # _force_rmtree couldn't fully remove target_dist, copytree can still
        # overwrite the remaining files in place rather than raising.
        shutil.copytree(src_dist, target_dist, dirs_exist_ok=True)
    except Exception as e:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_copy_build_output", detail=e))

    # Prefer the plugin project's own plugin.json for backend config so the
    # user's latest backend settings (depsStrategy, enabled, etc.) are honored
    # even if the FatNotes-stored manifest hasn't been re-imported.
    pack_manifest = _read_project_manifest(dev_path) or manifest

    # Pack plugin backend into <target_dist>/backend according to plugin.json[backend]
    # (Equivalent to `fn-ext pack-backend`; the plugin's backend/ lives at the
    # plugin project root, so `npm run build` alone does not produce dist/backend.)
    try:
        _pack_backend_to_target(dev_path, target_dist, pack_manifest, build_logs)
    except HTTPException:
        # Hard failures (e.g. vendor deps install failed/timed out) must abort
        # the build so a broken package (empty vendor dir) never gets exported.
        raise
    except Exception as e:
        build_logs.append(f"[backend] pack failed: {e}")

    # Write a package manifest that keeps the catalog UUID/id, but includes the
    # project's backend section. Without this, zip install only has the workspace
    # registry plugin.json (no backend), so hasBackend stays false after install.
    package_manifest = _merge_backend_into_package_manifest(manifest, pack_manifest)
    for dest in (
        os.path.join(target_local_dir, "plugin.json"),
        os.path.join(target_dist, "plugin.json"),
    ):
        try:
            fileService.write_json(dest, package_manifest)
        except Exception as e:
            build_logs.append(f"[backend] write package manifest failed ({dest}): {e}")

    now = fTime.now()
    # Prefer the plugin project's own version (plugin.json next to the source)
    # over the FatNotes-stored manifest, which can lag behind the project.
    version = (
        _safe(pack_manifest.get("version"))
        or _safe(manifest.get("version"))
        or "0.0.1"
    )
    built_index_path = _built_index_path()
    built_items = _read_json_list(built_index_path)
    found = False
    for it in built_items:
        if _safe(str(it.get("id") or "")) == pid:
            it["name"] = manifest.get("name") or it.get("name") or ""
            it["description"] = manifest.get("description") or it.get("description") or ""
            it["icon"] = manifest.get("icon") or it.get("icon") or ""
            it["version"] = version
            it["localPath"] = f"bespokePlugins/local/{pid}"
            it["buildTime"] = now
            it["manifest"] = manifest
            if "active" not in it:
                it["active"] = True
            found = True
            break
    if not found:
        built_items.append(
            {
                "id": pid,
                "name": manifest.get("name") or "",
                "description": manifest.get("description") or "",
                "icon": manifest.get("icon") or "",
                "version": version,
                "localPath": f"bespokePlugins/local/{pid}",
                "createTime": manifest.get("createTime") or now,
                "buildTime": now,
                "manifest": manifest,
                "active": True,
            }
        )
    _write_json_list(built_index_path, built_items)

    # Keep the source index in sync so the customization page, which lists
    # from this file, can show version / build time without waiting for a
    # later edit. Missing version is what made the card stay on "未构建".
    src_index_path = _src_index_path()
    src_items = _read_json_list(src_index_path)
    src_found = False
    for it in src_items:
        if _safe(str(it.get("id") or "")) == pid:
            it["version"] = version
            it["lastBuildTime"] = now
            src_found = True
            break
    if src_found:
        _write_json_list(src_index_path, src_items)

    project_root = ""
    if dev_path:
        project_root = os.path.dirname(dev_path.rstrip("\\/"))
    try:
        export_info = export_if_configured(
            extension_type="bespokePlugin",
            extension_id=pid,
            name=str(manifest.get("name") or ""),
            version=version,
            description=str(manifest.get("description") or ""),
            package_dir=target_local_dir,
            code=build_code,
            funcs_candidates=[
                os.path.join(project_root, "funcs.json") if project_root else "",
                os.path.join(dev_path, "funcs.json") if dev_path else "",
                os.path.join(src_dir, "funcs.json"),
                os.path.join(target_local_dir, "funcs.json"),
            ],
        )
    except BuildExportError as exc:
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.failed_to_export_build_result", detail=str(exc)),
        )

    return Resp.ok({
        "success": True,
        "active": True,
        "version": version,
        "buildTime": now,
        "logs": "\n".join(build_logs)[-4000:],
        "export": export_info,
    })


@bespokePluginApp.post("/buildBespokePlugin")
async def build_bespoke_plugin(input: BuildBespokePluginInput):
    # 构建主体为纯同步阻塞 IO（含 pip install vendor 依赖），放到线程池
    # 执行，避免长时间阻塞事件循环导致整个应用无响应。
    return await asyncio.to_thread(_build_bespoke_plugin_sync, input)


@bespokePluginApp.get("/getBespokePluginBuildStatus/{plugin_id}")
async def get_bespoke_plugin_build_status(plugin_id: str):
    pid = _safe(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    items = _read_json_list(_built_index_path())
    for it in items:
        if _safe(str(it.get("id") or "")) == pid:
            return Resp.ok({"isBuilt": True, "active": it.get("active", False)})
    return Resp.ok({"isBuilt": False, "active": False})


@bespokePluginApp.post("/toggleBespokePluginActive")
async def toggle_bespoke_plugin_active(input: ToggleBespokePluginActiveInput):
    pid = _safe(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    built_index_path = _built_index_path()
    items = _read_json_list(built_index_path)
    found = False
    for it in items:
        if _safe(str(it.get("id") or "")) == pid:
            it["active"] = bool(input.active)
            found = True
            break
    if not found:
        # also check install.json (installed remote plugin)
        install_path = _install_index_path()
        install_items = _read_json_list(install_path)
        for it in install_items:
            if _safe(str(it.get("extensionId") or "")) == pid:
                it["active"] = bool(input.active)
                found = True
                break
        if found:
            _write_json_list(install_path, install_items)
        else:
            raise HTTPException(status_code=404, detail=i18n_t("errors.no_built_or_installed_plugin_was_found"))
    else:
        _write_json_list(built_index_path, items)
    return Resp.ok({"success": True, "active": bool(input.active)})


@bespokePluginApp.get("/listActiveBespokePlugins")
async def list_active_bespoke_plugins():
    """列出所有激活的高级插件（本地已构建 + 已安装远程），返回前端加载所需的元信息。"""
    results: List[Dict[str, Any]] = []
    included_ids: set = set()

    # Dev-mode plugins (from src index) take the highest precedence: they are
    # loaded directly from the developer's dist folder, even when not yet built.
    src_items = _read_json_list(_src_index_path())
    for it in src_items:
        pid = _safe(str(it.get("id") or ""))
        if not pid:
            continue
        manifest = _read_manifest(pid)
        dev_mode = bool(
            it.get("devMode")
            if "devMode" in it
            else (manifest.get("devMode") if isinstance(manifest, dict) else False)
        )
        dev_path = _normalize_dev_path(
            it.get("devPath")
            if "devPath" in it
            else (manifest.get("devPath") if isinstance(manifest, dict) else "")
        )
        if not dev_mode or not dev_path or not os.path.isdir(dev_path):
            continue
        # Prefer the plugin project's own plugin.json (at dev_path or its parent)
        # so that edits like `backend.enabled` are picked up live without needing
        # to re-import the plugin into the workspace registry.
        dev_manifest = _read_manifest_from_dev_path(dev_path)
        if isinstance(dev_manifest, dict) and dev_manifest:
            manifest = dev_manifest
        mtime = _dev_remote_entry_mtime_ns(dev_path)
        # Put the dev version in the path so webpack chunk URLs also change - AgentCode
        entry_rel = f"/extensions/bespokePluginsDev/{pid}/__fat_dev_{mtime}/remoteEntry.js?t={mtime}"
        results.append(
            {
                "id": pid,
                "name": it.get("name") or (manifest or {}).get("name") or "",
                "description": it.get("description") or (manifest or {}).get("description") or "",
                "icon": it.get("icon") or (manifest or {}).get("icon") or "",
                "version": it.get("version") or (manifest or {}).get("version") or "",
                "active": True,
                "source": "local",
                "dev": True,
                "devMode": True,
                "devPath": dev_path,
                "entryUrl": entry_rel,
                "mfName": (manifest or {}).get("mfName") or f"plugin_{pid.replace('-', '_')}",
                "exposeKey": (manifest or {}).get("exposeKey") or "./plugin",
                "manifest": manifest or {},
                "hasBackend": _plugin_has_backend(manifest, dev_path),
            }
        )
        included_ids.add(pid)

    # Local built (developer plugins)
    local_items = _read_json_list(_built_index_path())
    for it in local_items:
        if it.get("active") is not True:
            continue
        pid = _safe(str(it.get("id") or ""))
        if not pid or pid in included_ids:
            continue
        # manifest may be embedded or stored next to dist
        manifest = it.get("manifest")
        local_root = _built_local_dir(pid)
        if not isinstance(manifest, dict):
            manifest_path = os.path.join(local_root, "plugin.json")
            try:
                manifest = fileService.read_json_to_dict(manifest_path, True)
            except Exception:
                manifest = {}
        entry_rel = f"/extensions/bespokePlugins/local/{pid}/dist/remoteEntry.js"
        results.append(
            {
                "id": pid,
                "name": it.get("name") or (manifest or {}).get("name") or "",
                "description": it.get("description") or (manifest or {}).get("description") or "",
                "icon": it.get("icon") or (manifest or {}).get("icon") or "",
                "version": it.get("version") or (manifest or {}).get("version") or "",
                "active": True,
                "source": "local",
                "dev": False,
                "devMode": False,
                "devPath": "",
                "entryUrl": entry_rel,
                "mfName": (manifest or {}).get("mfName") or f"plugin_{pid.replace('-', '_')}",
                "exposeKey": (manifest or {}).get("exposeKey") or "./plugin",
                "manifest": manifest or {},
                "hasBackend": _plugin_has_backend(manifest, local_root),
            }
        )
        included_ids.add(pid)

    # Installed remote
    install_items = _read_json_list(_install_index_path())
    for it in install_items:
        if it.get("active") is not True:
            continue
        pid = _safe(str(it.get("extensionId") or ""))
        if not pid or pid in included_ids:
            continue
        remote_root = _built_remote_dir(pid)
        manifest_path = os.path.join(remote_root, "plugin.json")
        try:
            manifest = fileService.read_json_to_dict(manifest_path, True)
        except Exception:
            manifest = {}
        if not isinstance(manifest, dict):
            manifest = {}
        # Backend-only plugin (no frontend entry): entryUrl 留空，
        # 前端 pluginLoader 据此只启动 backend、跳过 MF 前端加载。
        # 远程目录里的 plugin.json 有两种形态：项目原始 plugin.json 用
        # "entry" 字段，工作区注册表导出的 manifest 用 "main"（无 entry）。
        # 仅检查 "entry" 会把后者误判为 backend-only，导致已安装的前端
        # 插件（如 fat-charts）不再加载前端。以 dist/remoteEntry.js 是否
        # 实际存在为准——这正是 entryUrl 指向的文件。
        remote_entry_file = os.path.join(remote_root, "dist", "remoteEntry.js")
        has_frontend = os.path.isfile(remote_entry_file)
        entry_rel = (
            f"/extensions/bespokePlugins/remote/{pid}/dist/remoteEntry.js"
            if has_frontend
            else ""
        )
        results.append(
            {
                "id": pid,
                "name": manifest.get("name") or "",
                "description": manifest.get("description") or "",
                "icon": manifest.get("icon") or "",
                "version": it.get("version") or manifest.get("version") or "",
                "active": True,
                "source": "remote",
                "dev": False,
                "devMode": False,
                "devPath": "",
                "entryUrl": entry_rel,
                "mfName": manifest.get("mfName") or f"plugin_{pid.replace('-', '_')}",
                "exposeKey": manifest.get("exposeKey") or "./plugin",
                "manifest": manifest,
                "hasBackend": _plugin_has_backend(manifest, remote_root),
            }
        )

    return Resp.ok(results)


@bespokePluginApp.post("/updateBespokePluginDev")
async def update_bespoke_plugin_dev(input: UpdateBespokePluginDevInput):
    pid = _safe(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    manifest = _read_manifest(pid)
    if not manifest:
        raise HTTPException(status_code=404, detail=i18n_t("errors.plugin_not_found"))

    # Preserve existing values when input field is None.
    current_dev_path = _safe(manifest.get("devPath"))
    current_dev_mode = bool(manifest.get("devMode"))

    if input.devPath is None:
        new_dev_path = current_dev_path
    else:
        new_dev_path = _normalize_dev_path(input.devPath)
        if new_dev_path and not os.path.isdir(new_dev_path):
            raise HTTPException(status_code=400, detail=i18n_t("errors.development_directory_is_invalid_or_does_not_exi"))

    if input.devMode is None:
        new_dev_mode = current_dev_mode
    else:
        new_dev_mode = bool(input.devMode)

    # Cannot enable devMode without a valid devPath.
    if new_dev_mode and not new_dev_path:
        raise HTTPException(status_code=400, detail=i18n_t("errors.dev_mode_needs_a_valid_development_directory"))

    now = fTime.now()
    manifest["devMode"] = new_dev_mode
    manifest["devPath"] = new_dev_path
    manifest["lastUpdatedTime"] = now

    # Sync mfName from the plugin's own plugin.json when available so that
    # Module Federation will resolve against the name that the plugin's
    # webpack build actually exposes. This keeps us tolerant of plugins whose
    # UUID was assigned by a different FatNotes install or whose mfName was
    # hand-edited.
    if new_dev_path:
        dev_manifest = _read_manifest_from_dev_path(new_dev_path)
        dev_mf = _safe(dev_manifest.get("mfName")) or _safe(
            dev_manifest.get("container")
        )
        if dev_mf:
            manifest["mfName"] = dev_mf

    _write_manifest(pid, manifest)

    # Persist to src index
    index_path = _src_index_path()
    items = _read_json_list(index_path)
    updated = False
    for it in items:
        if _safe(str(it.get("id") or "")) == pid:
            it["devMode"] = new_dev_mode
            it["devPath"] = new_dev_path
            it["lastUpdatedTime"] = now
            updated = True
            break
    if updated:
        _write_json_list(index_path, items)

    return Resp.ok(
        {
            "id": pid,
            "devMode": new_dev_mode,
            "devPath": new_dev_path,
            "lastUpdatedTime": now,
        }
    )


@bespokePluginApp.get("/getDevPluginVersion/{plugin_id}")
async def get_dev_plugin_version(plugin_id: str):
    pid = _safe(plugin_id)
    if not pid:
        return Resp.ok({"version": 0})
    info = get_dev_path(pid)
    dev_path = info.get("devPath") or ""
    if not info.get("devMode") or not dev_path:
        return Resp.ok({"version": 0})
    return Resp.ok({"version": _dev_plugin_version_ns(dev_path)})


@bespokePluginApp.get("/getActiveBespokePlugin/{plugin_id}")
async def get_active_bespoke_plugin(plugin_id: str):
    """Return a single active plugin in the same shape as
    ``/listActiveBespokePlugins``.

    This is used by the frontend's ``refreshBespokePlugin`` thunk to
    re-fetch a fresh ``entryUrl`` (with an updated ``?t=<version>`` cache
    buster) after a dev-mode rebuild, so Module Federation bypasses the
    browser's cached ``remoteEntry.js``.
    """
    pid = _safe(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    all_active = await list_active_bespoke_plugins()
    # list_active_bespoke_plugins already returns Resp.ok(list); unwrap it.
    data = None
    if isinstance(all_active, dict):
        data = all_active.get("data")
    else:
        data = getattr(all_active, "data", None)
    if not isinstance(data, list):
        return Resp.ok(None)
    for item in data:
        if _safe(str(item.get("id") or "")) == pid:
            return Resp.ok(item)
    return Resp.ok(None)


@bespokePluginApp.get("/getBespokePluginConfig/{plugin_id}")
async def get_bespoke_plugin_config(plugin_id: str):
    pid = _safe(plugin_id)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    return Resp.ok(get_bespoke_plugin_conf(pid))


@bespokePluginApp.post("/setBespokePluginConfig")
async def set_bespoke_plugin_config(input: SetBespokePluginConfigInput):
    pid = _safe(input.pluginId)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    data = set_bespoke_plugin_conf(
        pid,
        input.config if isinstance(input.config, dict) else {},
        bool(input.merge if input.merge is not None else True),
    )
    return Resp.ok(data)


@bespokePluginApp.get("/getBespokePluginBoardConfig/{plugin_id}/{unique_key}")
async def get_bespoke_plugin_board_config(plugin_id: str, unique_key: str):
    pid = _safe(plugin_id)
    key = _safe_board_key(unique_key)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not key:
        raise HTTPException(status_code=400, detail=i18n_t("errors.unique_key_cannot_be_empty"))
    return Resp.ok(get_bespoke_plugin_board_conf(pid, key))


@bespokePluginApp.post("/setBespokePluginBoardConfig")
async def set_bespoke_plugin_board_config(input: SetBespokePluginBoardConfigInput):
    pid = _safe(input.pluginId)
    key = _safe_board_key(input.uniqueKey)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not key:
        raise HTTPException(status_code=400, detail=i18n_t("errors.unique_key_cannot_be_empty"))
    data = set_bespoke_plugin_board_conf(
        pid,
        key,
        input.config if isinstance(input.config, dict) else {},
        bool(input.merge if input.merge is not None else True),
    )
    return Resp.ok(data)


@bespokePluginApp.get("/getBespokePluginBoardDependencies/{plugin_id}/{unique_key}")
async def get_bespoke_plugin_board_dependencies_endpoint(plugin_id: str, unique_key: str):
    pid = _safe(plugin_id)
    key = _safe_board_key(unique_key)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not key:
        raise HTTPException(status_code=400, detail=i18n_t("errors.unique_key_cannot_be_empty"))
    return Resp.ok(get_bespoke_plugin_board_dependencies(pid, key))


@bespokePluginApp.post("/setBespokePluginBoardDependencies")
async def set_bespoke_plugin_board_dependencies_endpoint(
    input: SetBespokePluginBoardDependenciesInput,
):
    pid = _safe(input.pluginId)
    key = _safe_board_key(input.uniqueKey)
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.plugin_id_cannot_be_empty"))
    if not key:
        raise HTTPException(status_code=400, detail=i18n_t("errors.unique_key_cannot_be_empty"))
    data = set_bespoke_plugin_board_dependencies(
        pid,
        key,
        input.dependencies if isinstance(input.dependencies, list) else [],
        bool(input.merge if input.merge is not None else True),
    )
    return Resp.ok(data)

import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import zipfile
from typing import Any, Callable, Dict, Optional, Tuple

import requests

FFMPEG_DOWNLOAD_URL = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"

_install_lock = threading.Lock()
_status_lock = threading.Lock()
_cached_paths: Optional[Dict[str, Optional[str]]] = None
_status: Dict[str, Any] = {
    "state": "idle",
    "progress": 0,
    "error": "",
    "ready": False,
    "ffmpegPath": None,
    "ffplayPath": None,
    "ffprobePath": None,
}


def _is_dev() -> bool:
    return os.getenv("PY_MODE") == "dev"


def _normalize_exe_path(p: Any) -> Optional[str]:
    if not p:
        return None
    s = str(p).strip().strip('"').strip("'").strip()
    if not s:
        return None
    return os.path.normpath(s)


def _get_install_root() -> str:
    if not _is_dev() and getattr(sys, "frozen", False):
        base = os.path.dirname(sys.executable)
        return os.path.normpath(base)
    return os.path.normpath(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../")))


def _get_ffmpeg_plugin_dir() -> str:
    return os.path.normpath(os.path.join(_get_install_root(), "plugins", "ffmpeg"))

def _get_ffmpeg_cache_path() -> str:
    return os.path.normpath(os.path.join(_get_install_root(), "plugins", "ffmpeg", "ffmpeg.json"))

def _get_cache_path() -> str:
    cache_path = _get_ffmpeg_cache_path()
    os.makedirs(os.path.dirname(cache_path), exist_ok=True)
    return cache_path


def _empty_paths() -> Dict[str, Optional[str]]:
    return {"ffmpegPath": None, "ffplayPath": None, "ffprobePath": None}


def _paths_ready(paths: Optional[Dict[str, Optional[str]]]) -> bool:
    ffmpeg_path = (paths or {}).get("ffmpegPath")
    return bool(ffmpeg_path and os.path.isfile(ffmpeg_path))


def _set_status(
    state: Optional[str] = None,
    progress: Optional[int] = None,
    error: Optional[str] = None,
    paths: Optional[Dict[str, Optional[str]]] = None,
) -> None:
    with _status_lock:
        if state is not None:
            _status["state"] = state
        if progress is not None:
            _status["progress"] = max(0, min(100, int(progress)))
        if error is not None:
            _status["error"] = error
        if paths is not None:
            _status["ffmpegPath"] = paths.get("ffmpegPath")
            _status["ffplayPath"] = paths.get("ffplayPath")
            _status["ffprobePath"] = paths.get("ffprobePath")
            _status["ready"] = _paths_ready(paths)
            if _status["ready"] and state is None:
                _status["state"] = "ready"
                _status["progress"] = 100
                _status["error"] = ""


def get_ffmpeg_status() -> Dict[str, Any]:
    """返回 ffmpeg 准备状态，供启动后的非阻塞提示使用。"""
    with _status_lock:
        snapshot = dict(_status)
    if snapshot.get("ready") and snapshot.get("ffmpegPath") and os.path.isfile(str(snapshot["ffmpegPath"])):
        return snapshot
    cached = _cached_paths
    if _paths_ready(cached):
        snapshot.update(cached or {})
        snapshot["ready"] = True
        snapshot["state"] = "ready"
        snapshot["progress"] = 100
        snapshot["error"] = ""
    return snapshot


def _write_cache(ffmpeg_path: Optional[str], ffplay_path: Optional[str], ffprobe_path: Optional[str]) -> None:
    cache_path = _get_cache_path()
    payload = {
        "ffmpegPath": ffmpeg_path,
        "ffplayPath": ffplay_path,
        "ffprobePath": ffprobe_path,
        "updatedAtMs": int(time.time() * 1000),
    }
    try:
        from services import fileService

        fileService.write_json(cache_path, payload)
        return
    except Exception:
        pass
    try:
        with open(cache_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
    except Exception:
        return


def _read_cache() -> Optional[Dict[str, Optional[str]]]:
    cache_path = _get_cache_path()
    try:
        from services import fileService

        payload = fileService.read_json(cache_path)
    except Exception:
        try:
            with open(cache_path, "r", encoding="utf-8") as f:
                payload = json.load(f)
        except Exception:
            return None

    if not isinstance(payload, dict):
        return None

    ffmpeg_path = _normalize_exe_path(payload.get("ffmpegPath"))
    if not ffmpeg_path or not os.path.exists(ffmpeg_path) or not os.path.isfile(ffmpeg_path):
        return None

    ffplay_path = _normalize_exe_path(payload.get("ffplayPath"))
    ffprobe_path = _normalize_exe_path(payload.get("ffprobePath"))

    resolved_ffplay = _resolve_peer_exe(ffmpeg_path, "ffplay")
    resolved_ffprobe = _resolve_peer_exe(ffmpeg_path, "ffprobe")

    if not ffplay_path or not os.path.exists(ffplay_path) or not os.path.isfile(ffplay_path):
        ffplay_path = resolved_ffplay
    if not ffprobe_path or not os.path.exists(ffprobe_path) or not os.path.isfile(ffprobe_path):
        ffprobe_path = resolved_ffprobe

    if payload.get("ffplayPath") != ffplay_path or payload.get("ffprobePath") != ffprobe_path:
        _write_cache(ffmpeg_path, ffplay_path, ffprobe_path)

    return {"ffmpegPath": ffmpeg_path, "ffplayPath": ffplay_path, "ffprobePath": ffprobe_path}


def _resolve_peer_exe(ffmpeg_path: str, exe_name: str) -> Optional[str]:
    p = _normalize_exe_path(ffmpeg_path)
    if not p:
        return None
    base_dir = os.path.dirname(p)
    if not base_dir:
        return None
    candidates = [os.path.join(base_dir, exe_name)]
    if os.name == "nt":
        candidates.append(os.path.join(base_dir, f"{exe_name}.exe"))
    for c in candidates:
        if c and os.path.exists(c) and os.path.isfile(c):
            return os.path.normpath(c)
    return None


def _find_system_ffmpeg() -> Optional[str]:
    ffmpeg_home = os.getenv("FFMPEG_HOME") or os.getenv("FFMPEG_PATH")
    if ffmpeg_home:
        base = _normalize_exe_path(ffmpeg_home)
        if base:
            candidates = [
                os.path.join(base, "ffmpeg"),
                os.path.join(base, "ffmpeg.exe"),
                os.path.join(base, "bin", "ffmpeg"),
                os.path.join(base, "bin", "ffmpeg.exe"),
            ]
            for c in candidates:
                if c and os.path.exists(c) and os.path.isfile(c):
                    return os.path.normpath(c)

    found = shutil.which("ffmpeg")
    if found:
        return os.path.normpath(found)
    if os.name == "nt":
        found_exe = shutil.which("ffmpeg.exe")
        if found_exe:
            return os.path.normpath(found_exe)
    return None


def _find_plugin_ffmpeg(plugin_dir: str) -> Optional[str]:
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    candidates = [
        os.path.join(plugin_dir, exe),
        os.path.join(plugin_dir, "bin", exe),
    ]
    for c in candidates:
        if c and os.path.exists(c) and os.path.isfile(c):
            return os.path.normpath(c)
    return None


def _download(url: str, out_path: str, on_progress: Optional[Callable[[int], None]] = None) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with requests.get(url, stream=True, timeout=(10, 300)) as r:
        r.raise_for_status()
        total = 0
        try:
            total = int(r.headers.get("Content-Length") or 0)
        except Exception:
            total = 0
        downloaded = 0
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
                    downloaded += len(chunk)
                    if on_progress and total > 0:
                        on_progress(min(90, int(downloaded * 90 / total)))


def _extract_ffmpeg_zip(zip_path: str, target_dir: str) -> None:
    os.makedirs(target_dir, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as z:
        members = z.namelist()
        normalized = [(m, m.replace("\\", "/")) for m in members]
        if os.name == "nt":
            bin_members = [
                m
                for (m, n) in normalized
                if "/bin/" in n and not n.endswith("/") and (n.lower().endswith(".exe") or n.lower().endswith(".dll"))
            ]
        else:
            bin_members = [m for (m, n) in normalized if "/bin/" in n and not n.endswith("/")]

        for m in bin_members:
            name = os.path.basename(m)
            if not name:
                continue
            target = os.path.join(target_dir, name)
            with z.open(m) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)


# ---------------------------------------------------------------------------
# 系统 ffmpeg 版本门槛：用户机器上的系统 ffmpeg 版本必须 >= 宿主自带
# _static_ffmpeg_bin 的版本才允许复用，否则忽略系统 ffmpeg，改走自带/下载
# 副本，避免低版本 ffmpeg 在转码等节点运行期才暴露功能缺失。
# ---------------------------------------------------------------------------

_static_version_resolved = False
_static_version: Optional[Tuple[int, int]] = None


def _get_bundled_ffmpeg_path() -> Optional[str]:
    """自带 _static_ffmpeg_bin 目录里的 ffmpeg 路径（任意平台子目录）。"""
    exe_file = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    base = os.path.normpath(os.path.join(_get_install_root(), "localPyScripts", "_static_ffmpeg_bin"))
    if not os.path.isdir(base):
        return None
    try:
        names = os.listdir(base)
    except Exception:
        return None
    for name in names:
        p = os.path.join(base, name, exe_file)
        if os.path.isfile(p):
            return os.path.normpath(p)
    return None


def _parse_ffmpeg_version(output: str) -> Optional[Tuple[int, int]]:
    # 兼容 "ffmpeg version 8.0.1-essentials_build-www.gyan.dev" 与
    # "ffmpeg version n4.4.2-0ubuntu0.22.04.1"（Debian 系构建带 n 前缀）
    m = re.search(r"ffmpeg version\s+n?(\d+)\.(\d+)", output)
    if not m:
        return None
    return (int(m.group(1)), int(m.group(2)))


def _get_ffmpeg_version(exe_path: str) -> Optional[Tuple[int, int]]:
    try:
        proc = subprocess.run(
            [exe_path, "-version"],
            capture_output=True,
            text=True,
            timeout=15,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except Exception:
        return None
    if proc.returncode != 0:
        return None
    return _parse_ffmpeg_version(proc.stdout or "")


def _get_static_ffmpeg_version() -> Optional[Tuple[int, int]]:
    """自带静态 ffmpeg 的版本（懒解析、进程内缓存）；无自带二进制时返回 None。"""
    global _static_version_resolved, _static_version
    if not _static_version_resolved:
        _static_version_resolved = True
        bundled = _get_bundled_ffmpeg_path()
        _static_version = _get_ffmpeg_version(bundled) if bundled else None
    return _static_version


def _is_managed_ffmpeg_path(p: Optional[str]) -> bool:
    """路径是否位于宿主管理的 ffmpeg 目录（自带 _static_ffmpeg_bin 或 plugins/ffmpeg 下载目录）。"""
    if not p:
        return False
    # Windows 路径大小写不敏感（盘符大小写尤其不稳定），须用 normcase 归一后再比较
    norm = os.path.normcase(os.path.normpath(p))
    managed_bases = [
        _get_ffmpeg_plugin_dir(),
        os.path.join(_get_install_root(), "localPyScripts", "_static_ffmpeg_bin"),
    ]
    for base in managed_bases:
        base_prefix = os.path.normcase(os.path.normpath(base)) + os.sep
        if norm.startswith(base_prefix):
            return True
    return False


def _system_ffmpeg_acceptable(exe_path: str) -> bool:
    """系统 ffmpeg 复用条件：版本 >= 自带 _static_ffmpeg_bin 的版本。

    自带二进制不存在（如打包缺失）时不设门槛，保持旧有行为；
    版本探测失败的系统 ffmpeg 视为不可用，改走自带/下载副本。
    """
    baseline = _get_static_ffmpeg_version()
    if baseline is None:
        return True
    version = _get_ffmpeg_version(exe_path)
    if version is None:
        return False
    return version >= baseline


def _commit_paths(ffmpeg_path: str) -> Dict[str, Optional[str]]:
    global _cached_paths
    ffplay_path = _resolve_peer_exe(ffmpeg_path, "ffplay")
    ffprobe_path = _resolve_peer_exe(ffmpeg_path, "ffprobe")
    env_home = os.path.dirname(ffmpeg_path)
    if env_home:
        os.environ["FFMPEG_HOME"] = env_home
    _write_cache(ffmpeg_path, ffplay_path, ffprobe_path)
    paths = {"ffmpegPath": ffmpeg_path, "ffplayPath": ffplay_path, "ffprobePath": ffprobe_path}
    _cached_paths = dict(paths)
    _set_status(state="ready", progress=100, error="", paths=paths)
    return dict(paths)


def _resolve_local_paths() -> Dict[str, Optional[str]]:
    """只查本地缓存、系统 PATH、已下载目录和自带副本，不访问网络。"""
    cached = _read_cache()
    if cached and cached.get("ffmpegPath"):
        # 老缓存可能指向低版本系统 ffmpeg：管理目录外的缓存路径同样要过
        # 版本门槛，不通过则继续往下重新解析，后续自带/下载会覆写缓存
        if _is_managed_ffmpeg_path(cached["ffmpegPath"]) or _system_ffmpeg_acceptable(cached["ffmpegPath"]):
            return _commit_paths(cached["ffmpegPath"])

    ffmpeg_path = _find_system_ffmpeg()
    if (
        ffmpeg_path
        and os.path.exists(ffmpeg_path)
        and (_is_managed_ffmpeg_path(ffmpeg_path) or _system_ffmpeg_acceptable(ffmpeg_path))
    ):
        return _commit_paths(ffmpeg_path)

    plugin_ffmpeg = _find_plugin_ffmpeg(_get_ffmpeg_plugin_dir())
    if plugin_ffmpeg:
        return _commit_paths(plugin_ffmpeg)

    bundled = _get_bundled_ffmpeg_path()
    if bundled:
        return _commit_paths(bundled)

    return _empty_paths()


def resolve_ffmpeg_paths() -> Dict[str, Optional[str]]:
    """本地探测 ffmpeg。找不到时返回空路径，不触发下载。"""
    with _install_lock:
        if _paths_ready(_cached_paths):
            return dict(_cached_paths or _empty_paths())
        _set_status(state="resolving", progress=0, error="")
        paths = _resolve_local_paths()
        if _paths_ready(paths):
            return paths
        _set_status(state="idle", progress=0, error="", paths=_empty_paths())
        return paths


def _download_and_extract_ffmpeg() -> Optional[str]:
    plugin_dir = _get_ffmpeg_plugin_dir()
    zip_tmp = os.path.join(plugin_dir, "ffmpeg-release-essentials.zip")
    try:
        if os.path.exists(zip_tmp):
            os.remove(zip_tmp)
    except Exception:
        pass
    _set_status(state="downloading", progress=0, error="")
    _download(
        FFMPEG_DOWNLOAD_URL,
        zip_tmp,
        on_progress=lambda pct: _set_status(state="downloading", progress=pct),
    )
    _set_status(state="extracting", progress=92, error="")
    _extract_ffmpeg_zip(zip_tmp, plugin_dir)
    try:
        os.remove(zip_tmp)
    except Exception:
        pass
    return _find_plugin_ffmpeg(plugin_dir)


def ensure_ffmpeg_installed(force_download: bool = False) -> Dict[str, Optional[str]]:
    """确保 ffmpeg 可用。本地没有时才下载；并发调用共用同一次安装。"""
    global _cached_paths
    with _install_lock:
        if _paths_ready(_cached_paths) and not force_download:
            return dict(_cached_paths or _empty_paths())

        if not force_download:
            _set_status(state="resolving", progress=0, error="")
            local = _resolve_local_paths()
            if _paths_ready(local):
                return local

        ffmpeg_path = None if force_download else _find_plugin_ffmpeg(_get_ffmpeg_plugin_dir())
        if (force_download or not ffmpeg_path) and os.name == "nt":
            try:
                ffmpeg_path = _download_and_extract_ffmpeg()
            except Exception as e:
                _cached_paths = None
                _set_status(state="error", progress=0, error=str(e) or "download_failed", paths=_empty_paths())
                print(f"ensure_ffmpeg_installed download failed: {e}")
                return _empty_paths()

        if ffmpeg_path and os.path.exists(ffmpeg_path):
            return _commit_paths(ffmpeg_path)

        _cached_paths = None
        _set_status(state="error", progress=0, error="ffmpeg_not_available", paths=_empty_paths())
        return _empty_paths()


def warmup_ffmpeg() -> None:
    """启动后后台准备 ffmpeg。失败不影响主界面，媒体功能仍可按需重试。"""
    try:
        ensure_ffmpeg_installed()
    except Exception as e:
        _set_status(state="error", progress=0, error=str(e) or "warmup_failed", paths=_empty_paths())
        print(f"warmup_ffmpeg failed: {e}")

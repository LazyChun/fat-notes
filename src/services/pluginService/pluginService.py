import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import zipfile
from typing import Any, Dict, Optional, Tuple

import requests

FFMPEG_DOWNLOAD_URL = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"

_lock = threading.Lock()
_cached_paths: Optional[Dict[str, Optional[str]]] = None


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


def _download(url: str, out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with requests.get(url, stream=True, timeout=(10, 300)) as r:
        r.raise_for_status()
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)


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


def ensure_ffmpeg_installed(force_download: bool = False) -> Dict[str, Optional[str]]:
    global _cached_paths
    with _lock:
        if _cached_paths is not None and not force_download:
            return dict(_cached_paths)

    if not force_download:
        cached = _read_cache()
        if cached and cached.get("ffmpegPath"):
            # 老缓存可能指向低版本系统 ffmpeg：管理目录外的缓存路径同样要过
            # 版本门槛，不通过则继续往下重新解析，后续自带/下载会覆写缓存
            if _is_managed_ffmpeg_path(cached["ffmpegPath"]) or _system_ffmpeg_acceptable(cached["ffmpegPath"]):
                env_home = os.path.dirname(cached["ffmpegPath"])
                if env_home:
                    os.environ["FFMPEG_HOME"] = env_home
                with _lock:
                    _cached_paths = dict(cached)
                    return dict(_cached_paths)

        ffmpeg_path = _find_system_ffmpeg()
        if (
            ffmpeg_path
            and os.path.exists(ffmpeg_path)
            and (_is_managed_ffmpeg_path(ffmpeg_path) or _system_ffmpeg_acceptable(ffmpeg_path))
        ):
            ffplay_path = _resolve_peer_exe(ffmpeg_path, "ffplay")
            ffprobe_path = _resolve_peer_exe(ffmpeg_path, "ffprobe")
            env_home = os.path.dirname(ffmpeg_path)
            if env_home:
                os.environ["FFMPEG_HOME"] = env_home
            _write_cache(ffmpeg_path, ffplay_path, ffprobe_path)
            with _lock:
                _cached_paths = {"ffmpegPath": ffmpeg_path, "ffplayPath": ffplay_path, "ffprobePath": ffprobe_path}
                return dict(_cached_paths)

    plugin_dir = _get_ffmpeg_plugin_dir()
    ffmpeg_path = None

    if force_download and os.name == "nt":
        zip_tmp = os.path.join(plugin_dir, "ffmpeg-release-essentials.zip")
        try:
            if os.path.exists(zip_tmp):
                os.remove(zip_tmp)
        except Exception:
            pass
        _download(FFMPEG_DOWNLOAD_URL, zip_tmp)
        _extract_ffmpeg_zip(zip_tmp, plugin_dir)
        try:
            os.remove(zip_tmp)
        except Exception:
            pass
        ffmpeg_path = _find_plugin_ffmpeg(plugin_dir)
    else:
        ffmpeg_path = _find_plugin_ffmpeg(plugin_dir)

    if (not ffmpeg_path or not os.path.exists(ffmpeg_path)) and os.name == "nt":
        zip_tmp = os.path.join(plugin_dir, "ffmpeg-release-essentials.zip")
        try:
            if os.path.exists(zip_tmp):
                os.remove(zip_tmp)
        except Exception:
            pass
        _download(FFMPEG_DOWNLOAD_URL, zip_tmp)
        _extract_ffmpeg_zip(zip_tmp, plugin_dir)
        try:
            os.remove(zip_tmp)
        except Exception:
            pass
        ffmpeg_path = _find_plugin_ffmpeg(plugin_dir)

    ffplay_path = _resolve_peer_exe(ffmpeg_path, "ffplay") if ffmpeg_path else None
    ffprobe_path = _resolve_peer_exe(ffmpeg_path, "ffprobe") if ffmpeg_path else None

    if ffmpeg_path and os.path.exists(ffmpeg_path):
        env_home = os.path.dirname(ffmpeg_path)
        if env_home:
            os.environ["FFMPEG_HOME"] = env_home
        _write_cache(ffmpeg_path, ffplay_path, ffprobe_path)

    with _lock:
        _cached_paths = {"ffmpegPath": ffmpeg_path, "ffplayPath": ffplay_path, "ffprobePath": ffprobe_path}
        return dict(_cached_paths)

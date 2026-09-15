import json
import os
import shutil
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


def ensure_ffmpeg_installed(force_download: bool = False) -> Dict[str, Optional[str]]:
    global _cached_paths
    with _lock:
        if _cached_paths is not None and not force_download:
            return dict(_cached_paths)

    if not force_download:
        cached = _read_cache()
        if cached and cached.get("ffmpegPath"):
            env_home = os.path.dirname(cached["ffmpegPath"])
            if env_home:
                os.environ["FFMPEG_HOME"] = env_home
            with _lock:
                _cached_paths = dict(cached)
                return dict(_cached_paths)

        ffmpeg_path = _find_system_ffmpeg()
        if ffmpeg_path and os.path.exists(ffmpeg_path):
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

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

import asyncio
import os
import platform
import re
import shutil
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse, unquote
from urllib.request import url2pathname
from locales import t as i18n_t


class PlayVideoExecutor(BaseNodeExecutor):
    _cached_ffmpeg_path: Optional[str] = None
    _cached_ffplay_path: Optional[str] = None
    _cached_ffprobe_path: Optional[str] = None
    _ffplay_help_cache: Dict[str, str] = {}
    _ansi_escape_re = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
    _window_title = "FatNotes Video"

    @property
    def node_type(self) -> str:
        return "playVideo"

    @staticmethod
    def _normalize_exe_path(p: object) -> Optional[str]:
        if not isinstance(p, str):
            return None
        s = p.strip().strip('"').strip("'").strip()
        if not s:
            return None
        s = os.path.expandvars(os.path.expanduser(s))
        return os.path.normpath(s)

    def _normalize_video_path(self, raw):
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        s = raw.strip().strip('"').strip("'").strip()
        if not s:
            return None

        lower = s.lower()
        if lower in ("undefined", "null", "none"):
            return None

        if lower.startswith("file://"):
            u = urlparse(s)
            if u.path:
                s = url2pathname(unquote(u.path))
                if os.name == "nt" and s.startswith("\\") and len(s) > 3 and s[2] == ":":
                    s = s[1:]

        s = os.path.expandvars(os.path.expanduser(s))
        return os.path.normpath(s)

    @staticmethod
    def _clamp_int(v: object, lo: int, hi: int, default: int) -> int:
        try:
            n = int(v)  # type: ignore[arg-type]
        except Exception:
            return default
        if n < lo:
            return lo
        if n > hi:
            return hi
        return n

    @staticmethod
    def _clamp_float(v: object, lo: float, hi: float, default: float) -> float:
        try:
            n = float(v)  # type: ignore[arg-type]
        except Exception:
            return default
        if n < lo:
            return lo
        if n > hi:
            return hi
        return n

    @staticmethod
    def _coerce_bool(v: object, default: bool) -> bool:
        if isinstance(v, bool):
            return v
        if v is None:
            return default
        if isinstance(v, (int, float)):
            return bool(v)
        if isinstance(v, str):
            s = v.strip().lower()
            if s in ("1", "true", "yes", "y", "on"):
                return True
            if s in ("0", "false", "no", "n", "off"):
                return False
        return default

    @staticmethod
    def _no_console_kwargs() -> Dict[str, Any]:
        # 打包后的主程序是 windowed（console=False）。此时再启动 ffplay / ffprobe
        # 这类控制台程序，不带 CREATE_NO_WINDOW 会弹出黑色控制台；控制台关闭事件
        # 还可能打断后端进程，前端表现为 TypeError: network error。
        if os.name != "nt":
            return {}
        flags = int(getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000))
        flags |= int(getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200))
        return {"creationflags": flags}

    @staticmethod
    def _field(obj: object, key: str, default: Any = None) -> Any:
        if obj is None:
            return default
        if isinstance(obj, dict):
            return obj[key] if key in obj else default
        extra = getattr(obj, "__pydantic_extra__", None)
        if isinstance(extra, dict) and key in extra and extra[key] is not None:
            return extra[key]
        sentinel = object()
        value = getattr(obj, key, sentinel)
        if value is sentinel or value is None:
            return default
        return value

    def _opt(self, inputs: Dict[str, Any], node: object, key: str, default: Any) -> Any:
        if isinstance(inputs, dict) and inputs.get(key) is not None:
            return inputs.get(key)
        return self._field(node, key, default)

    @staticmethod
    def _build_atempo_chain(speed: float) -> str:
        s = float(speed)
        if s <= 0:
            s = 1.0

        parts: List[float] = []
        while s > 2.0:
            parts.append(2.0)
            s /= 2.0
        while s < 0.5:
            parts.append(0.5)
            s /= 0.5
        parts.append(s)

        return ",".join([f"atempo={p:.6g}" for p in parts])

    async def _run_exec(
        self,
        args: List[str],
        *,
        env: Optional[Dict[str, str]] = None,
        timeout: Optional[float] = None,
    ) -> tuple[int, bytes, bytes]:
        # 必须走事件循环自己的子进程接口。在 Windows Proactor 循环里直接 Popen
        # 占用管道，会把已经连上的 SSE 请求复位，前端就是 TypeError: network error。
        proc = await asyncio.create_subprocess_exec(
            *[str(a) for a in args],
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            stdin=asyncio.subprocess.DEVNULL,
            env=env,
            **self._no_console_kwargs(),
        )
        try:
            if timeout is None:
                stdout, stderr = await proc.communicate()
            else:
                stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout)
        except TimeoutError:
            try:
                proc.kill()
            except ProcessLookupError:
                pass
            try:
                await proc.communicate()
            except Exception:
                pass
            raise
        return int(proc.returncode or 0), stdout or b"", stderr or b""

    async def _get_ffplay_help_text(self, ffplay_path: str) -> str:
        cached = self._ffplay_help_cache.get(ffplay_path)
        if cached is not None:
            return cached
        try:
            _code, stdout, stderr = await self._run_exec([ffplay_path, "-h"], timeout=8)
            text = stdout.decode("utf-8", "replace") + "\n" + stderr.decode("utf-8", "replace")
        except Exception:
            text = ""
        self._ffplay_help_cache[ffplay_path] = text
        return text

    async def _ffplay_supports_option(self, ffplay_path: str, option: str) -> bool:
        if not ffplay_path:
            return False
        help_text = (await self._get_ffplay_help_text(ffplay_path)).lower()
        opt = (option or "").strip().lower()
        if not opt:
            return False
        # 探测失败时仍保留窗口标题 / 无边框等配置，避免打包环境下选项被静默丢掉。
        if not help_text.strip():
            return True
        if not opt.startswith("-"):
            opt = "-" + opt
        return opt in help_text

    @classmethod
    def _sanitize_ffplay_output(cls, text: str, max_len: int = 4000) -> str:
        if not text:
            return ""
        s = text.replace("\r", "\n")
        s = cls._ansi_escape_re.sub("", s)
        s = "".join([ch for ch in s if ch.isprintable() or ch in ("\n", "\t")]).strip()
        if max_len > 0 and len(s) > max_len:
            return s[:max_len].rstrip() + "...(truncated)"
        return s

    @staticmethod
    def _resolve_peer_exe(ffmpeg_path: str, exe_name: str) -> Optional[str]:
        p = PlayVideoExecutor._normalize_exe_path(ffmpeg_path)
        if not p:
            return None
        base_dir = os.path.dirname(p)
        if not base_dir:
            return None
        candidates = [os.path.join(base_dir, exe_name)]
        if os.name == "nt":
            candidates.append(os.path.join(base_dir, f"{exe_name}.exe"))
        for c in candidates:
            if c and os.path.exists(c):
                return c
        return None

    def _get_project_root(self) -> str:
        return os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../"))

    def _find_bundled_exe(self, exe_name: str) -> Optional[str]:
        exe_file = f"{exe_name}.exe" if os.name == "nt" else exe_name
        base = os.path.normpath(os.path.join(self._get_project_root(), "localPyScripts", "_static_ffmpeg_bin"))
        if not os.path.isdir(base):
            return None
        try:
            names = os.listdir(base)
        except Exception:
            return None
        for name in names:
            p = os.path.join(base, name, exe_file)
            if os.path.exists(p) and os.path.isfile(p):
                return os.path.normpath(p)
        return None

    def _load_ffmpeg_paths_from_plugin_service(self) -> None:
        try:
            from services import pluginService

            paths = pluginService.ensure_ffmpeg_installed()
        except Exception:
            return

        if not isinstance(paths, dict):
            return

        ffmpeg_path = self._normalize_exe_path(paths.get("ffmpegPath"))
        ffplay_path = self._normalize_exe_path(paths.get("ffplayPath"))
        ffprobe_path = self._normalize_exe_path(paths.get("ffprobePath"))

        if ffmpeg_path and os.path.exists(ffmpeg_path):
            self.__class__._cached_ffmpeg_path = ffmpeg_path
        if ffplay_path and os.path.exists(ffplay_path):
            self.__class__._cached_ffplay_path = ffplay_path
        if ffprobe_path and os.path.exists(ffprobe_path):
            self.__class__._cached_ffprobe_path = ffprobe_path

        if self.__class__._cached_ffmpeg_path:
            env_home = os.path.dirname(self.__class__._cached_ffmpeg_path)
            if env_home and not os.getenv("FFMPEG_HOME") and not os.getenv("FFMPEG_PATH"):
                os.environ["FFMPEG_HOME"] = env_home

    def _fetch_ffmpeg_via_plugin_service(self) -> Optional[str]:
        bundled = self._find_bundled_exe("ffmpeg")
        if bundled and os.path.exists(bundled):
            return bundled

        self._load_ffmpeg_paths_from_plugin_service()
        if self.__class__._cached_ffmpeg_path and os.path.exists(self.__class__._cached_ffmpeg_path):
            return self.__class__._cached_ffmpeg_path
        return None

    def _find_ffplay(self) -> Optional[str]:
        if self.__class__._cached_ffplay_path and os.path.exists(self.__class__._cached_ffplay_path):
            return self.__class__._cached_ffplay_path

        env_path = os.getenv("FFPLAY_PATH")
        if env_path:
            p = str(env_path).strip().strip('"').strip("'").strip()
            if p and os.path.exists(p):
                self.__class__._cached_ffplay_path = p
                return p

        ffmpeg_home = os.getenv("FFMPEG_HOME") or os.getenv("FFMPEG_PATH")
        if ffmpeg_home:
            base = str(ffmpeg_home).strip().strip('"').strip("'").strip()
            if base:
                candidates = [
                    os.path.join(base, "ffplay"),
                    os.path.join(base, "ffplay.exe"),
                    os.path.join(base, "bin", "ffplay"),
                    os.path.join(base, "bin", "ffplay.exe"),
                ]
                for c in candidates:
                    if c and os.path.exists(c):
                        self.__class__._cached_ffplay_path = c
                        return c

        found = shutil.which("ffplay")
        if found:
            self.__class__._cached_ffplay_path = found
            return found
        if os.name == "nt":
            found_exe = shutil.which("ffplay.exe")
            if found_exe:
                self.__class__._cached_ffplay_path = found_exe
                return found_exe

            pf = os.getenv("ProgramFiles") or "C:\\Program Files"
            pf86 = os.getenv("ProgramFiles(x86)") or "C:\\Program Files (x86)"
            local_app_data = os.getenv("LOCALAPPDATA") or ""
            known_dirs = [
                os.path.join("C:\\", "ffmpeg", "bin"),
                os.path.join(pf, "ffmpeg", "bin"),
                os.path.join(pf, "FFmpeg", "bin"),
                os.path.join(pf, "Gyan", "FFmpeg", "bin"),
                os.path.join(pf86, "ffmpeg", "bin"),
                os.path.join(pf86, "FFmpeg", "bin"),
            ]
            if local_app_data:
                known_dirs.append(os.path.join(local_app_data, "Programs", "ffmpeg", "bin"))
                known_dirs.append(os.path.join(local_app_data, "ffmpeg", "bin"))

            for d in known_dirs:
                c = os.path.join(d, "ffplay.exe")
                if os.path.exists(c):
                    self.__class__._cached_ffplay_path = c
                    return c

        bundled_ffplay = self._find_bundled_exe("ffplay")
        if bundled_ffplay and os.path.exists(bundled_ffplay):
            self.__class__._cached_ffplay_path = bundled_ffplay
            return bundled_ffplay

        ffmpeg_path = self.__class__._cached_ffmpeg_path
        if not ffmpeg_path or not os.path.exists(ffmpeg_path):
            ffmpeg_path = self._fetch_ffmpeg_via_plugin_service()

        if ffmpeg_path and os.path.exists(ffmpeg_path):
            ffplay_path = self._resolve_peer_exe(ffmpeg_path, "ffplay")
            ffprobe_path = self._resolve_peer_exe(ffmpeg_path, "ffprobe")
            self.__class__._cached_ffmpeg_path = ffmpeg_path
            self.__class__._cached_ffprobe_path = ffprobe_path if ffprobe_path and os.path.exists(ffprobe_path) else self.__class__._cached_ffprobe_path
            if ffplay_path and os.path.exists(ffplay_path):
                self.__class__._cached_ffplay_path = ffplay_path
            if ffmpeg_path:
                env_home = os.path.dirname(ffmpeg_path)
                if env_home and not os.getenv("FFMPEG_HOME") and not os.getenv("FFMPEG_PATH"):
                    os.environ["FFMPEG_HOME"] = env_home
            if self.__class__._cached_ffplay_path and os.path.exists(self.__class__._cached_ffplay_path):
                return self.__class__._cached_ffplay_path
        return None

    def _find_ffprobe(self) -> Optional[str]:
        if self.__class__._cached_ffprobe_path and os.path.exists(self.__class__._cached_ffprobe_path):
            return self.__class__._cached_ffprobe_path
        if self.__class__._cached_ffmpeg_path and os.path.exists(self.__class__._cached_ffmpeg_path):
            ffprobe_peer = self._resolve_peer_exe(self.__class__._cached_ffmpeg_path, "ffprobe")
            if ffprobe_peer and os.path.exists(ffprobe_peer):
                self.__class__._cached_ffprobe_path = ffprobe_peer
                return ffprobe_peer

        found = shutil.which("ffprobe")
        if found:
            self.__class__._cached_ffprobe_path = found
            return found
        if os.name == "nt":
            found_exe = shutil.which("ffprobe.exe")
            if found_exe:
                self.__class__._cached_ffprobe_path = found_exe
                return found_exe

        ffmpeg_path = self.__class__._cached_ffmpeg_path
        if not ffmpeg_path or not os.path.exists(ffmpeg_path):
            ffmpeg_path = self._fetch_ffmpeg_via_plugin_service()
        if ffmpeg_path and os.path.exists(ffmpeg_path):
            ffprobe_peer = self._resolve_peer_exe(ffmpeg_path, "ffprobe")
            if ffprobe_peer and os.path.exists(ffprobe_peer):
                self.__class__._cached_ffmpeg_path = ffmpeg_path
                self.__class__._cached_ffprobe_path = ffprobe_peer
                env_home = os.path.dirname(ffmpeg_path)
                if env_home and not os.getenv("FFMPEG_HOME") and not os.getenv("FFMPEG_PATH"):
                    os.environ["FFMPEG_HOME"] = env_home
                return ffprobe_peer
        return None

    async def _detect_video_codec_tag(self, video_path: str) -> Optional[str]:
        ffprobe = self._find_ffprobe()
        if not ffprobe:
            return None

        _code, stdout, _stderr = await self._run_exec(
            [
                ffprobe,
                "-v",
                "quiet",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=codec_tag_string",
                "-of",
                "default=nw=1:nk=1",
                video_path,
            ]
        )
        if _code != 0:
            return None
        tag = stdout.decode("utf-8", "replace").strip()
        return tag or None

    async def _detect_video_duration_seconds(self, video_path: str) -> Optional[float]:
        ffprobe = self._find_ffprobe()
        if not ffprobe:
            return None

        _code, stdout, _stderr = await self._run_exec(
            [
                ffprobe,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=nw=1:nk=1",
                video_path,
            ]
        )
        if _code != 0:
            return None
        raw = stdout.decode("utf-8", "replace").strip()
        if not raw:
            return None
        try:
            v = float(raw)
        except Exception:
            return None
        if v <= 0:
            return None
        return v

    @staticmethod
    def _should_fallback_to_system_player(detail: str) -> bool:
        if os.name != "nt":
            return False
        d = (detail or "").lower()
        return any(
            k in d
            for k in (
                "unknown codec",
                "no codec could be found",
                "unknown decoder",
                "failed to set value",
                "option not found",
                "could not initialize sdl",
                "sdl_createwindow",
                "failed to create window",
                "no such file",
                "invalid data",
            )
        )

    @staticmethod
    async def _open_with_system_player(video_path: str, hide_header: bool = False) -> None:
        if os.name == "nt":
            player = os.getenv("FN_VIDEO_PLAYER")
            if player:
                p = str(player).strip().strip('"').strip("'").strip()
                if p and os.path.exists(p) and os.path.isfile(p):
                    def _run_player() -> None:
                        args: List[str] = [p]
                        base = os.path.basename(p).lower()
                        if hide_header and "vlc" in base:
                            args.append("--no-video-title-show")
                        args.append(video_path)
                        subprocess.Popen(args, close_fds=True, **PlayVideoExecutor._no_console_kwargs())  # noqa: S603
                    await asyncio.to_thread(_run_player)
                    return

            errors: List[str] = []

            try:
                await asyncio.to_thread(os.startfile, video_path)  # type: ignore[attr-defined]
                return
            except Exception as e:
                msg = str(e).strip() or repr(e)
                errors.append(f"os.startfile: {msg}")

            try:
                def _run_ps() -> None:
                    escaped = video_path.replace("'", "''")
                    subprocess.run(
                        [
                            "powershell",
                            "-NoProfile",
                            "-NonInteractive",
                            "-OutputFormat",
                            "Text",
                            "-Command",
                            f"Start-Process -FilePath '{escaped}'",
                        ],
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                        check=False,
                        **PlayVideoExecutor._no_console_kwargs(),
                    )
                await asyncio.to_thread(_run_ps)
                return
            except Exception as e:
                msg = str(e).strip() or repr(e)
                errors.append(f"Start-Process: {msg}")

            try:
                def _run_cmd() -> None:
                    subprocess.run(
                        ["cmd", "/c", "start", "", video_path],
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                        check=False,
                        **PlayVideoExecutor._no_console_kwargs(),
                    )
                await asyncio.to_thread(_run_cmd)
                return
            except Exception as e:
                msg = str(e).strip() or repr(e)
                errors.append(f"cmd start: {msg}")

            raise RuntimeError("; ".join(errors) if errors else "Failed to open system player")

        system = platform.system()
        if system == "Darwin":
            proc = await asyncio.create_subprocess_exec("open", video_path)
            await proc.communicate()
            return

        proc = await asyncio.create_subprocess_exec("xdg-open", video_path)
        await proc.communicate()

    async def _open_with_system_player_autoclose(
        self,
        video_path: str,
        auto_close: bool,
        expected_duration_s: Optional[float],
    ) -> List[str]:
        if not auto_close:
            await self._open_with_system_player(video_path)
            return ["Opened with system player (autoClose disabled)"]

        duration_s = expected_duration_s
        if duration_s is None:
            duration_s = await self._detect_video_duration_seconds(video_path)

        if os.name != "nt":
            await self._open_with_system_player(video_path)
            if duration_s is None:
                return ["Opened with system player (autoClose enabled; duration unknown)"]
            await asyncio.sleep(max(0.0, float(duration_s)) + 1.5)
            return ["Opened with system player (autoClose enabled; waited for duration)"]

        player = os.getenv("FN_VIDEO_PLAYER")
        if player:
            p = str(player).strip().strip('"').strip("'").strip()
            if p and os.path.exists(p) and os.path.isfile(p):
                args: List[str] = [p]
                base = os.path.basename(p).lower()
                if "vlc" in base:
                    args.extend(["--play-and-exit", "--no-video-title-show"])
                args.append(video_path)

                def _spawn() -> subprocess.Popen:
                    return subprocess.Popen(args, close_fds=True, **self._no_console_kwargs())  # noqa: S603

                proc = await asyncio.to_thread(_spawn)
                if duration_s is None:
                    return ["Opened with FN_VIDEO_PLAYER (autoClose enabled; duration unknown)"]
                await asyncio.sleep(max(0.0, float(duration_s)) + 1.5)
                if proc.poll() is None:
                    def _terminate() -> None:
                        try:
                            proc.terminate()
                        except Exception:
                            pass
                    await asyncio.to_thread(_terminate)
                return ["Opened with FN_VIDEO_PLAYER (autoClose enabled)"]

        pid: Optional[int] = None

        try:
            def _run_ps_start() -> subprocess.CompletedProcess[str]:
                escaped = video_path.replace("'", "''")
                return subprocess.run(
                    [
                        "powershell",
                        "-NoProfile",
                        "-NonInteractive",
                        "-OutputFormat",
                        "Text",
                        "-Command",
                        f"$p=Start-Process -FilePath '{escaped}' -PassThru; $p.Id",
                    ],
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    check=False,
                    **self._no_console_kwargs(),
                )

            ps_proc = await asyncio.to_thread(_run_ps_start)
            if ps_proc.returncode == 0:
                raw = (ps_proc.stdout or "").strip().splitlines()[-1:].pop() if (ps_proc.stdout or "").strip() else ""
                try:
                    pid = int(str(raw).strip())
                except Exception:
                    pid = None
        except Exception:
            pid = None

        if pid is None:
            await self._open_with_system_player(video_path)
            if duration_s is None:
                return ["Opened with system player (autoClose enabled; duration unknown)"]
            await asyncio.sleep(max(0.0, float(duration_s)) + 1.5)
            return ["Opened with system player (autoClose enabled; waited for duration)"]

        if duration_s is None:
            return ["Opened with system player (autoClose enabled; duration unknown; pid captured)"]

        await asyncio.sleep(max(0.0, float(duration_s)) + 1.5)

        def _taskkill() -> None:
            subprocess.run(  # noqa: S603
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                check=False,
                **self._no_console_kwargs(),
            )

        await asyncio.to_thread(_taskkill)
        return ["Opened with system player (autoClose enabled; taskkilled by pid)"]

    @staticmethod
    def _try_set_process_window_opacity_with_tkinter(pid: int, opacity: int, timeout_s: float = 5.0) -> bool:
        if os.name != "nt":
            return False
        if not pid:
            return False
        if opacity >= 100:
            return False
        try:
            import tkinter as tk
            import ctypes
            from ctypes import wintypes
        except Exception:
            return False

        alpha = int(round(max(0.0, min(100.0, float(opacity))) * 255.0 / 100.0))

        user32 = ctypes.windll.user32

        user32.EnumWindows.argtypes = [ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM), wintypes.LPARAM]
        user32.EnumWindows.restype = wintypes.BOOL

        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD

        user32.IsWindowVisible.argtypes = [wintypes.HWND]
        user32.IsWindowVisible.restype = wintypes.BOOL

        user32.GetWindowLongW.argtypes = [wintypes.HWND, ctypes.c_int]
        user32.GetWindowLongW.restype = ctypes.c_long

        user32.SetWindowLongW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_long]
        user32.SetWindowLongW.restype = ctypes.c_long

        user32.SetLayeredWindowAttributes.argtypes = [wintypes.HWND, wintypes.COLORREF, wintypes.BYTE, wintypes.DWORD]
        user32.SetLayeredWindowAttributes.restype = wintypes.BOOL

        GWL_EXSTYLE = -20
        WS_EX_LAYERED = 0x00080000
        LWA_ALPHA = 0x00000002

        start = time.perf_counter()
        found_hwnd: List[int] = []

        def _find_hwnd() -> Optional[int]:
            found_hwnd.clear()

            @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
            def _enum(hwnd: int, _lparam: int) -> bool:
                proc_id = wintypes.DWORD()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(proc_id))
                if int(proc_id.value) != int(pid):
                    return True
                if not user32.IsWindowVisible(hwnd):
                    return True
                found_hwnd.append(int(hwnd))
                return False

            user32.EnumWindows(_enum, 0)
            return found_hwnd[0] if found_hwnd else None

        ok: List[bool] = [False]

        try:
            if getattr(sys, "frozen", False):
                base = getattr(sys, "_MEIPASS", "") or ""
                if base:
                    os.environ.setdefault("TCL_LIBRARY", os.path.join(base, "tcl"))
                    os.environ.setdefault("TK_LIBRARY", os.path.join(base, "tk"))
            root = tk.Tk()
            root.withdraw()
        except Exception:
            return False

        def _tick() -> None:
            hwnd = _find_hwnd()
            if hwnd:
                try:
                    ex_style = int(user32.GetWindowLongW(hwnd, GWL_EXSTYLE))
                    user32.SetWindowLongW(hwnd, GWL_EXSTYLE, ex_style | WS_EX_LAYERED)
                    ok[0] = bool(user32.SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA))
                except Exception:
                    ok[0] = False
                root.quit()
                return

            if (time.perf_counter() - start) >= float(timeout_s):
                root.quit()
                return

            root.after(50, _tick)

        root.after(0, _tick)
        try:
            root.mainloop()
        finally:
            try:
                root.destroy()
            except Exception:
                pass

        return ok[0]

    async def execute(self, node, context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.perf_counter()
        inputs = self.prepare_inputs(node, context)

        video_path_raw = self._field(node, "videoPath", None)
        if isinstance(video_path_raw, str):
            resolved = context.resolve_value(video_path_raw)
            if resolved is not None:
                video_path_raw = resolved

        video_path = self._normalize_video_path(video_path_raw)

        if not video_path:
            raise ValueError(i18n_t("errors.video_path_is_required"))
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file not found: {video_path}")
        if not os.path.isfile(video_path):
            raise ValueError(i18n_t("errors.video_path_must_be_a_file", detail=video_path))

        ext = os.path.splitext(video_path)[1].lower()
        is_animated_image = ext in (".gif", ".webp")

        async def _open_in_browser(reason: str) -> NodeExecutionResult:
            try:
                uri = Path(os.path.abspath(video_path)).as_uri()
                ok = await asyncio.to_thread(webbrowser.open, uri)
                if not ok:
                    raise RuntimeError(i18n_t("errors.webbrowser_open_returned_false"))
                time_used_ms = int((time.perf_counter() - started_at) * 1000)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
                    inputs=inputs,
                    logs=[f"Opened {ext} file in browser ({reason}): {video_path}"],
                )
            except Exception as e:
                raise RuntimeError(i18n_t("errors.failed_to_open_browser_for", detail=ext, extra=e)) from e

        volume = self._clamp_int(self._opt(inputs, node, "volume", 50), 0, 100, 50)
        play_speed = self._clamp_float(self._opt(inputs, node, "playSpeed", 1.0), 0.1, 5.0, 1.0)
        auto_close = self._coerce_bool(self._opt(inputs, node, "autoClose", True), True)
        is_mute = self._coerce_bool(self._opt(inputs, node, "isMute", False), False)
        loop_count = self._clamp_int(self._opt(inputs, node, "loopCount", 1), 1, 9999, 1)
        screen_type = str(self._field(node, "screenType", "window") or "window")
        hide_header = self._coerce_bool(self._opt(inputs, node, "hideHeader", False), False)
        window_opacity = self._clamp_int(self._opt(inputs, node, "windowOpacity", 100), 0, 100, 100)

        ffplay = await asyncio.to_thread(self._find_ffplay)
        if not ffplay:
            if is_animated_image:
                return await _open_in_browser("ffplay not found")
            try:
                logs = await self._open_with_system_player_autoclose(
                    video_path,
                    auto_close=auto_close,
                    expected_duration_s=None,
                )
                time_used_ms = int((time.perf_counter() - started_at) * 1000)
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
                    inputs=inputs,
                    logs=["ffplay not found"] + logs,
                )
            except Exception as e:
                msg = str(e).strip() or repr(e)
                raise RuntimeError(
                    i18n_t("errors.ffplay_was_not_found_install_ffmpeg_and_add_it_t", detail=msg)
                ) from e

        region = self._field(node, "region", None)
        window_position = self._field(node, "windowPosition", None)

        env = os.environ.copy()

        if screen_type == "custom" and region is not None:
            x = self._field(region, "x", None)
            y = self._field(region, "y", None)
            w = self._field(region, "w", None)
            h = self._field(region, "h", None)
            if x is not None and y is not None:
                env["SDL_VIDEO_WINDOW_POS"] = f"{int(x)},{int(y)}"
            if w is not None and h is not None:
                env["FN_FFPLAY_WIN_SIZE"] = f"{int(w)},{int(h)}"
        elif screen_type == "window" and window_position is not None:
            x = self._field(window_position, "x", None)
            y = self._field(window_position, "y", None)
            if x is not None and y is not None:
                env["SDL_VIDEO_WINDOW_POS"] = f"{int(x)},{int(y)}"

        size_override = env.get("FN_FFPLAY_WIN_SIZE", "")
        win_w: Optional[int] = None
        win_h: Optional[int] = None
        if size_override and "," in size_override:
            a, b = size_override.split(",", 1)
            try:
                win_w = int(a.strip())
                win_h = int(b.strip())
            except Exception:
                win_w = None
                win_h = None

        pre_logs: List[str] = []

        base_cmd: List[str] = [ffplay, "-hide_banner", "-nostats", "-loglevel", "error"]
        if auto_close:
            base_cmd.append("-autoexit")

        if screen_type == "full":
            base_cmd.append("-fs")

        supports_window_title = await self._ffplay_supports_option(ffplay, "-window_title")
        if supports_window_title:
            base_cmd.extend(["-window_title", self._window_title])

        if hide_header:
            supports_noborder = await self._ffplay_supports_option(ffplay, "-noborder")
            if supports_noborder:
                base_cmd.append("-noborder")
            else:
                pre_logs.append("ffplay does not support -noborder; ignored hideHeader")

            supports_always_on_top = await self._ffplay_supports_option(ffplay, "-alwaysontop")
            if supports_always_on_top:
                base_cmd.append("-alwaysontop")

        effective_mute = is_mute or is_animated_image

        if effective_mute:
            base_cmd.append("-an")

        if win_w is not None and win_h is not None and win_w > 0 and win_h > 0:
            base_cmd.extend(["-x", str(win_w), "-y", str(win_h)])

        vf = f"setpts=PTS/{play_speed:.6g}"
        base_cmd.extend(["-vf", vf])
        if not effective_mute:
            vol_ratio = max(0.0, min(100.0, float(volume))) / 100.0
            af_parts = [self._build_atempo_chain(play_speed)]
            if vol_ratio != 1.0:
                af_parts.append(f"volume={vol_ratio:.6g}")
            base_cmd.extend(["-af", ",".join(af_parts)])
        base_cmd.append(video_path)

        system = platform.system()
        if system == "Darwin":
            env.pop("SDL_VIDEO_WINDOW_POS", None)

        used_system_player = False

        codec_tag = await self._detect_video_codec_tag(video_path)
        if os.name == "nt" and codec_tag is not None:
            if codec_tag.lower() in {"hvc1", "hev1"}:
                force_system = str(os.getenv("FN_VIDEO_H265_FORCE_SYSTEM_PLAYER") or "").strip().lower() in (
                    "1",
                    "true",
                    "yes",
                    "y",
                    "on",
                )
                if force_system:
                    try:
                        logs = await self._open_with_system_player_autoclose(
                            video_path,
                            auto_close=auto_close,
                            expected_duration_s=await self._detect_video_duration_seconds(video_path),
                        )
                        time_used_ms = int((time.perf_counter() - started_at) * 1000)
                        return NodeExecutionResult(
                            status=ExecutionStatus.SUCCESS,
                            outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
                            inputs=inputs,
                            logs=["Opened with system player (H.265 forced)"] + logs,
                        )
                    except Exception as e:
                        msg = str(e).strip()
                        if not msg:
                            msg = repr(e)
                        raise RuntimeError(
                            i18n_t("errors.the_video_is_h_265_hvc1_hev1_and_the_system_play", detail=msg)
                        ) from e
        logs: List[str] = list(pre_logs)

        for i in range(loop_count):
            loop_start = time.perf_counter()
            try:
                proc = await asyncio.create_subprocess_exec(
                    *[str(a) for a in base_cmd],
                    stdout=asyncio.subprocess.DEVNULL,
                    stderr=asyncio.subprocess.PIPE,
                    stdin=asyncio.subprocess.DEVNULL,
                    env=env,
                    **self._no_console_kwargs(),
                )

                opacity_task: Optional[asyncio.Task[bool]] = None
                if window_opacity != 100 and proc.pid:
                    opacity_task = asyncio.create_task(
                        asyncio.to_thread(
                            self._try_set_process_window_opacity_with_tkinter,
                            int(proc.pid),
                            int(window_opacity),
                        ),
                    )

                _stdout, err_bytes = await proc.communicate()
                err_bytes = err_bytes or b""

                opacity_ok: Optional[bool] = None
                if opacity_task is not None:
                    try:
                        opacity_ok = await opacity_task
                    except Exception:
                        opacity_ok = False
                    if opacity_ok is False:
                        logs.append(f"Failed to apply windowOpacity={window_opacity}")

                err = err_bytes.decode("utf-8", errors="replace")
                err_clean = self._sanitize_ffplay_output(err)

                # Check for silent failures even if return code is 0
                if proc.returncode == 0:
                    err_lower = err_clean.lower()
                    if "could not initialize sdl" in err_lower or "failed to create window" in err_lower:
                        detail = f"ffplay window creation failed: {err_clean}"
                        if is_animated_image:
                            return await _open_in_browser(detail)
                        if self._should_fallback_to_system_player(detail):
                            await self._open_with_system_player(video_path, hide_header=hide_header)
                            used_system_player = True
                            break
                        raise RuntimeError(detail)

                    duration = time.perf_counter() - loop_start
                    if duration < 0.5:
                        logs.append("Warning: Video playback finished very quickly (< 500ms). The video might be very short or failed to start properly.")

                if proc.returncode != 0:
                    detail = err_clean.strip() or f"ffplay failed with code {proc.returncode}"
                    if not detail:
                        detail = f"ffplay failed with code {proc.returncode}"
                    if is_animated_image:
                        return await _open_in_browser(detail)
                    if self._should_fallback_to_system_player(detail):
                        extra = await self._open_with_system_player_autoclose(
                            video_path,
                            auto_close=auto_close,
                            expected_duration_s=await self._detect_video_duration_seconds(video_path),
                        )
                        time_used_ms = int((time.perf_counter() - started_at) * 1000)
                        return NodeExecutionResult(
                            status=ExecutionStatus.SUCCESS,
                            outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
                            inputs=inputs,
                            logs=["Opened with system player (ffplay fallback)"] + extra,
                        )
                    raise RuntimeError(detail)
            except Exception as e:
                msg = str(e).strip()
                if not msg:
                    msg = repr(e)
                if is_animated_image:
                    return await _open_in_browser(msg)
                if self._should_fallback_to_system_player(msg):
                    extra = await self._open_with_system_player_autoclose(
                        video_path,
                        auto_close=auto_close,
                        expected_duration_s=await self._detect_video_duration_seconds(video_path),
                    )
                    time_used_ms = int((time.perf_counter() - started_at) * 1000)
                    return NodeExecutionResult(
                        status=ExecutionStatus.SUCCESS,
                        outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
                        inputs=inputs,
                        logs=["Opened with system player (ffplay exception fallback)"] + extra,
                    )
                raise

        time_used_ms = int((time.perf_counter() - started_at) * 1000)
        
        final_logs = ["Opened with system player"] if used_system_player else logs
        
        return NodeExecutionResult(
            status=ExecutionStatus.SUCCESS,
            outputs={"videoPath": video_path, "timeUsedMs": time_used_ms},
            inputs=inputs,
            logs=final_logs,
        )


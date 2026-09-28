from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
import platform
import os
import asyncio
import time
import base64
import subprocess
import re
import shutil
import sys
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse, unquote
from urllib.request import url2pathname
from locales import t as i18n_t

class PlayAudioExecutor(BaseNodeExecutor):
    _cached_ffmpeg_path: Optional[str] = None
    _cached_ffplay_path: Optional[str] = None
    _cached_ffprobe_path: Optional[str] = None
    _ffplay_help_cache: Dict[str, str] = {}
    _ansi_escape_re = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")

    @property
    def node_type(self) -> str:
        return "playAudio"

    @staticmethod
    def _normalize_exe_path(p: object) -> Optional[str]:
        if not isinstance(p, str):
            return None
        s = p.strip().strip('"').strip("'").strip()
        if not s:
            return None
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

    @classmethod
    def _get_ffplay_help_text(cls, ffplay_path: str) -> str:
        cached = cls._ffplay_help_cache.get(ffplay_path)
        if cached is not None:
            return cached
        try:
            proc = subprocess.run(
                [ffplay_path, "-h"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                check=False,
            )
            text = f"{proc.stdout or ''}\n{proc.stderr or ''}"
        except Exception:
            text = ""
        cls._ffplay_help_cache[ffplay_path] = text
        return text

    @classmethod
    def _ffplay_supports_option(cls, ffplay_path: str, option: str) -> bool:
        if not ffplay_path:
            return False
        help_text = cls._get_ffplay_help_text(ffplay_path).lower()
        opt = (option or "").strip().lower()
        if not opt:
            return False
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
        p = PlayAudioExecutor._normalize_exe_path(ffmpeg_path)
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

    def _normalize_audio_path(self, raw):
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

    async def execute(self, node, context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.perf_counter()
        inputs = self.prepare_inputs(node, context)
        
        # 1. Parse parameters
        audio_path_raw = getattr(node, "audioPath", None)

        if isinstance(audio_path_raw, str):
            resolved = context.resolve_value(audio_path_raw)
            if resolved is not None:
                audio_path_raw = resolved

        # Ensure we have a string path
        audio_path = self._normalize_audio_path(audio_path_raw)

        # 2. File validation
        if not audio_path:
             raise ValueError(i18n_t("errors.audio_path_is_required"))
        
        if not os.path.exists(audio_path):
             raise FileNotFoundError(f"Audio file not found: {audio_path}")
        
        if not os.path.isfile(audio_path):
             raise ValueError(i18n_t("errors.audio_path_must_be_a_file", detail=audio_path))

        volume = self._clamp_int(inputs.get("volume", getattr(node, "volume", 50)), 0, 100, 50)
        play_speed = self._clamp_float(inputs.get("playSpeed", getattr(node, "playSpeed", 1.0)), 0.1, 5.0, 1.0)
        loop_count = self._clamp_int(inputs.get("loopCount", getattr(node, "loopCount", 1)), 1, 9999, 1)

        # 3. Try ffplay first
        ffplay = await asyncio.to_thread(self._find_ffplay)
        if ffplay:
            try:
                base_cmd = [ffplay, "-nodisp", "-autoexit", "-hide_banner", "-nostats", "-loglevel", "error"]
                
                # Speed and Volume
                af_filters: List[str] = []
                
                # Speed
                if play_speed != 1.0:
                    af_filters.append(self._build_atempo_chain(play_speed))
                
                # Volume
                vol_ratio = max(0.0, min(100.0, float(volume))) / 100.0
                if vol_ratio != 1.0:
                    af_filters.append(f"volume={vol_ratio:.6g}")
                
                if af_filters:
                    base_cmd.extend(["-af", ",".join(af_filters)])
                
                base_cmd.append(audio_path)
                
                logs: List[str] = []
                used_fallback = False
                
                for i in range(loop_count):
                    def _run() -> subprocess.CompletedProcess:
                        return subprocess.run(
                            base_cmd,
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.PIPE,
                            stdin=subprocess.DEVNULL,
                            check=False
                        )
                    proc = await asyncio.to_thread(_run)
                    
                    if proc.returncode != 0:
                        err = (proc.stderr or b"").decode("utf-8", errors="replace")
                        err_clean = self._sanitize_ffplay_output(err)
                        detail = err_clean.strip() or f"ffplay failed with code {proc.returncode}"
                        
                        if self._should_fallback_to_system_player(detail):
                            used_fallback = True
                            break # Break loop to fallback
                        
                        raise RuntimeError(detail)

                if not used_fallback:
                    time_used_ms = int((time.perf_counter() - started_at) * 1000)
                    return NodeExecutionResult(
                        status=ExecutionStatus.SUCCESS,
                        outputs={"audioPath": audio_path, "timeUsedMs": time_used_ms},
                        inputs=inputs,
                        logs=logs or ["Played with ffplay"]
                    )
            except Exception as e:
                # If ffplay failed, fall through to system player
                # We can log this if needed, but for now silent fallback is safer unless it was a fatal error
                pass

        # 4. Fallback to System Audio playback
        system = platform.system()
        
        try:
            if system == "Windows":
                await self._play_windows(audio_path, volume, play_speed, loop_count)
            elif system == "Darwin": # macOS
                await self._play_mac(audio_path, volume, play_speed, loop_count)
            else: # Linux
                await self._play_linux(audio_path, volume, play_speed, loop_count)
                
        except Exception as e:
            msg = str(e).strip()
            if not msg:
                msg = repr(e)
            raise RuntimeError(i18n_t("errors.failed_to_play_audio", detail=msg))

        time_used_ms = int((time.perf_counter() - started_at) * 1000)
        return NodeExecutionResult(
            status=ExecutionStatus.SUCCESS,
            outputs={"audioPath": audio_path, "timeUsedMs": time_used_ms},
            inputs=inputs
        )

    async def _play_windows(self, path: str, volume: float, speed: float, loop: int):
        p = str(path)
        p_lower = p.lower()
        safe_speed = float(speed) if float(speed) > 0 else 1.0
        safe_loop = int(loop) if int(loop) > 0 else 1

        if p_lower.endswith(".wav") and safe_speed == 1.0:
            try:
                import winsound

                for _ in range(safe_loop):
                    winsound.PlaySound(p, winsound.SND_FILENAME | winsound.SND_SYNC)
                return
            except Exception:
                pass

        # Normalize volume to 0-1 range
        vol_float = max(0, min(100, float(volume))) / 100.0
        safe_path = p.replace("'", "''")
        
        # PowerShell script
        ps_script = f"""
$ErrorActionPreference = 'Stop';
$ProgressPreference = 'SilentlyContinue';
$path = '{safe_path}';
$volume = {vol_float};
$speed = {safe_speed};
$loop = {safe_loop};

Add-Type -AssemblyName presentationCore;
$mediaPlayer = New-Object System.Windows.Media.MediaPlayer;
$resolved = $path;
try {{
    $resolved = (Resolve-Path -LiteralPath $path).Path
}} catch {{
    try {{
        $resolved = [System.IO.Path]::GetFullPath($path)
    }} catch {{
    }}
}}
try {{
    $uri = [System.Uri]::new($resolved);
    $mediaPlayer.Open($uri);
    $mediaPlayer.Volume = $volume;
    $mediaPlayer.SpeedRatio = $speed;

    for ($i=0; $i -lt $loop; $i++) {{
        $mediaPlayer.Position = [TimeSpan]::Zero;
        $mediaPlayer.Play();
        
        $timeout = 0
        while ($mediaPlayer.NaturalDuration.HasTimeSpan -eq $false -and $timeout -lt 50) {{
            Start-Sleep -Milliseconds 100
            $timeout++
        }}

        if ($mediaPlayer.NaturalDuration.HasTimeSpan -eq $false) {{
            throw ('Media open timeout or unsupported format: ' + $resolved)
        }}
        
        if ($mediaPlayer.NaturalDuration.HasTimeSpan) {{
            $duration = $mediaPlayer.NaturalDuration.TimeSpan.TotalSeconds
            $waitTime = $duration / $speed
            if ($waitTime -lt 0) {{
                $waitTime = $duration
            }}
            Start-Sleep -Seconds $waitTime
            Start-Sleep -Milliseconds 200
        }}
    }}
}} catch {{
    $msg = $_.Exception.Message
    if (-not $msg) {{ $msg = ($_ | Out-String) }}
    [Console]::Error.WriteLine($msg)
    exit 1
}} finally {{
    try {{ $mediaPlayer.Close() }} catch {{}}
}}
"""
        # Use EncodedCommand to avoid quoting issues with cmd.exe wrapper
        encoded_script = base64.b64encode(ps_script.encode('utf-16le')).decode('utf-8')
        
        def _run() -> subprocess.CompletedProcess:
            return subprocess.run(
                [
                    "powershell",
                    "-NoProfile",
                    "-NonInteractive",
                    "-OutputFormat",
                    "Text",
                    "-EncodedCommand",
                    encoded_script,
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                check=False,
            )

        completed = await asyncio.to_thread(_run)

        if completed.returncode != 0:
            err_msg = (completed.stderr or "").strip()
            out_msg = (completed.stdout or "").strip()
            detail = " ".join([x for x in [err_msg, out_msg] if x])
            if not detail:
                detail = "unknown error"
            raise RuntimeError(i18n_t("errors.powershell_error_code", detail=completed.returncode, extra=detail))

    async def _play_mac(self, path: str, volume: float, speed: float, loop: int):
        # afplay supports volume (not speed directly easily without other tools, but basic support)
        # afplay -v volume (0-255, logarithmic? man page says 1 is normal)
        # We'll treat volume 50 as 1 approx? Or just use it as is if 0-1.
        # Actually afplay volume is a multiplier, default 1.
        
        vol_float = max(0, min(100, float(volume))) / 50.0 # 50 -> 1.0
        
        cmd = ["afplay", path, "-v", str(vol_float)]
        # Rate/Speed is -r
        cmd.extend(["-r", str(speed)])
        
        for _ in range(loop):
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()
            if process.returncode != 0:
                raise RuntimeError(i18n_t("errors.afplay_error", detail=stderr.decode().strip()))

    async def _play_linux(self, path: str, volume: float, speed: float, loop: int):
        # Try aplay or mpg123
        # Simple implementation using aplay for wav or mpg123 for mp3
        # For better compatibility, we might just assume mpg123 is installed or similar
        
        # This is a basic fallback
        cmd = []
        if path.endswith(".mp3"):
            cmd = ["mpg123", path]
            # mpg123 volume control? -f factor
        else:
            cmd = ["aplay", path]
            
        for _ in range(loop):
             process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
             stdout, stderr = await process.communicate()
             if process.returncode != 0:
                raise RuntimeError((stderr or b"").decode(errors="replace").strip() or "linux audio play failed")

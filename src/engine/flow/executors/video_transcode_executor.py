import asyncio
import os
import shutil
import subprocess
import time
from typing import Any, Dict, Optional, TYPE_CHECKING
from urllib.parse import urlparse, unquote
from urllib.request import url2pathname

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import VideoTranscodeNode


def _safe_filename(name: str) -> str:
    s = (name or "").strip()
    if not s:
        return "video"
    bad = '<>:"/\\|?*\n\r\t'
    for ch in bad:
        s = s.replace(ch, "_")
    s = s.strip(". ")
    return s if s else "video"


def _normalize_file_path(raw: object) -> Optional[str]:
    if raw is None:
        return None
    if not isinstance(raw, str):
        return str(raw)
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


def _is_dir_like(p: str) -> bool:
    if not p:
        return False
    if p.endswith(os.sep):
        return True
    if os.altsep and p.endswith(os.altsep):
        return True
    return os.path.isdir(p)


def _normalize_format(raw: object) -> Optional[str]:
    if raw is None:
        return None
    s = str(raw).strip()
    if not s:
        return None
    s = s.lstrip(".").lower()
    return s or None


def _output_format_from_path(p: str) -> Optional[str]:
    if not p:
        return None
    _, ext = os.path.splitext(p)
    ext = (ext or "").lstrip(".").lower()
    return ext or None


def _replace_ext(p: str, ext: str) -> str:
    base, _ = os.path.splitext(p)
    return base + "." + ext


def _has_ext(p: str) -> bool:
    if not p:
        return False
    base, ext = os.path.splitext(p)
    return bool(base and ext and ext.strip("."))


def _find_ffmpeg() -> Optional[str]:
    try:
        from .play_audio_executor import PlayAudioExecutor

        p = PlayAudioExecutor()._fetch_ffmpeg_via_plugin_service()
        if p and os.path.exists(p):
            return os.path.normpath(p)
    except Exception:
        pass

    found = shutil.which("ffmpeg")
    if found and os.path.exists(found):
        return os.path.normpath(found)
    if os.name == "nt":
        found_exe = shutil.which("ffmpeg.exe")
        if found_exe and os.path.exists(found_exe):
            return os.path.normpath(found_exe)
    return None


def _has_audio_stream(ffmpeg_path: str, video_path: str) -> bool:
    try:
        proc = subprocess.run(
            [ffmpeg_path, "-hide_banner", "-i", video_path],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        text_out = f"{proc.stdout or ''}\n{proc.stderr or ''}"
        return "Audio:" in text_out
    except Exception:
        return False


class VideoTranscodeExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "videoTranscode"

    def validate(self, node: "VideoTranscodeNode") -> ValidationResult:
        errors = []
        raw_delay = getattr(node, "delayAfterAction", 0)
        try:
            delay_ms = int(raw_delay or 0)
            if delay_ms < 0:
                errors.append("delayAfterAction must be >= 0")
        except Exception:
            errors.append(f"Invalid delayAfterAction: {raw_delay}")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "VideoTranscodeNode", context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.perf_counter()
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            raw_video_path = getattr(node, "videoPath", None)
            if isinstance(raw_video_path, str):
                resolved = context.resolve_value(raw_video_path)
                if resolved is not None:
                    raw_video_path = resolved
            video_path = _normalize_file_path(raw_video_path)

            if not video_path:
                raise ValueError(i18n_t("errors.video_path_cannot_be_empty"))
            if not os.path.exists(video_path):
                raise FileNotFoundError(f"Video file not found: {video_path}")
            if not os.path.isfile(video_path):
                raise ValueError(i18n_t("errors.video_path_must_be_a_file", detail=video_path))

            raw_output_path = getattr(node, "outputVideoPath", None)
            if isinstance(raw_output_path, str):
                resolved = context.resolve_value(raw_output_path)
                if resolved is not None:
                    raw_output_path = resolved
            output_video_path_raw = _normalize_file_path(raw_output_path) or ""

            raw_fmt = getattr(node, "outputVideoFormat", None)
            if isinstance(raw_fmt, str):
                resolved = context.resolve_value(raw_fmt)
                if resolved is not None:
                    raw_fmt = resolved
            fmt_from_param = _normalize_format(raw_fmt)

            fmt_from_path = _output_format_from_path(output_video_path_raw) if output_video_path_raw else None
            output_video_format = fmt_from_param or fmt_from_path or "mp4"

            raw_volume = getattr(node, "volume", None)
            if isinstance(raw_volume, str):
                resolved = context.resolve_value(raw_volume)
                if resolved is not None:
                    raw_volume = resolved
            volume: Optional[int] = None
            if raw_volume is not None and str(raw_volume).strip() != "":
                try:
                    v = int(float(raw_volume))
                except Exception:
                    raise ValueError(i18n_t("errors.invalid_volume", detail=raw_volume))
                volume = max(0, min(100, v))

            fps_raw = getattr(node, "frameRate", None)
            if isinstance(fps_raw, str):
                resolved = context.resolve_value(fps_raw)
                if resolved is not None:
                    fps_raw = resolved
            frame_rate: Optional[float] = None
            if fps_raw is not None and str(fps_raw).strip() != "":
                try:
                    frame_rate = float(fps_raw)
                except Exception:
                    raise ValueError(i18n_t("errors.invalid_framerate", detail=fps_raw))
                if frame_rate <= 0:
                    raise ValueError(i18n_t("errors.frame_rate_must_be_greater_than_0"))

            input_base = _safe_filename(os.path.splitext(os.path.basename(video_path))[0] or "video")

            output_video_path = ""
            if not output_video_path_raw:
                from services.configService.configService import get_default_videos_path

                output_video_path = os.path.join(
                    get_default_videos_path(),
                    "videoTranscodeNodes",
                    str(node.id),
                    f"{input_base}.{output_video_format}",
                )
            else:
                if _is_dir_like(output_video_path_raw):
                    output_video_path = os.path.join(output_video_path_raw, f"{input_base}.{output_video_format}")
                else:
                    output_video_path = output_video_path_raw
                    if not _has_ext(output_video_path):
                        output_video_path = _replace_ext(output_video_path, output_video_format)
                    elif fmt_from_param:
                        output_video_path = _replace_ext(output_video_path, output_video_format)

            output_video_path = os.path.normpath(output_video_path)
            os.makedirs(os.path.dirname(output_video_path), exist_ok=True)

            if os.path.normcase(os.path.abspath(output_video_path)) == os.path.normcase(os.path.abspath(video_path)):
                raise ValueError(i18n_t("errors.output_video_path_must_differ_from_the_video_pat"))

            ffmpeg_path = await asyncio.to_thread(_find_ffmpeg)
            if not ffmpeg_path or not os.path.exists(ffmpeg_path):
                raise RuntimeError(i18n_t("errors.ffmpeg_is_not_available"))

            has_audio = False
            if volume is not None:
                has_audio = await asyncio.to_thread(_has_audio_stream, ffmpeg_path, video_path)

            cmd = [
                ffmpeg_path,
                "-y",
                "-hide_banner",
                "-nostats",
                "-loglevel",
                "error",
                "-i",
                video_path,
            ]

            if frame_rate is not None:
                cmd += ["-r", str(frame_rate)]

            if volume is not None and has_audio:
                cmd += ["-af", f"volume={float(volume) / 100.0}"]

            if fmt_from_param:
                cmd += ["-f", output_video_format]

            cmd.append(output_video_path)

            def _run() -> subprocess.CompletedProcess[str]:
                return subprocess.run(
                    cmd,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    check=False,
                )

            proc = await asyncio.to_thread(_run)
            if proc.returncode != 0:
                detail = (proc.stderr or proc.stdout or "").strip()
                raise RuntimeError(detail or f"ffmpeg failed with code {proc.returncode}")

            raw_delay = getattr(node, "delayAfterAction", 0)
            if isinstance(raw_delay, str):
                resolved = context.resolve_value(raw_delay)
                if resolved is not None:
                    raw_delay = resolved
            delay_ms = int(raw_delay or 0)
            if delay_ms < 0:
                delay_ms = 0
            if delay_ms > 0:
                await asyncio.sleep(delay_ms / 1000.0)

            time_used_ms = int((time.perf_counter() - started_at) * 1000)
            result = {
                "videoPath": video_path,
                "outputVideoPath": output_video_path,
                "outputVideoFormat": output_video_format,
                "volume": volume,
                "frameRate": frame_rate,
                "timeUsedMs": time_used_ms,
            }

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)


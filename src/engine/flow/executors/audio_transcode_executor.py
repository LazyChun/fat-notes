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
    from c_types.Flow import AudioTranscodeNode


def _safe_filename(name: str) -> str:
    s = (name or "").strip()
    if not s:
        return "audio"
    bad = '<>:"/\\|?*\n\r\t'
    for ch in bad:
        s = s.replace(ch, "_")
    s = s.strip(". ")
    return s if s else "audio"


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


class AudioTranscodeExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "audioTranscode"

    def validate(self, node: "AudioTranscodeNode") -> ValidationResult:
        errors = []
        raw_delay = getattr(node, "delayAfterAction", 0)
        try:
            delay_ms = int(raw_delay or 0)
            if delay_ms < 0:
                errors.append("delayAfterAction must be >= 0")
        except Exception:
            errors.append(f"Invalid delayAfterAction: {raw_delay}")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "AudioTranscodeNode", context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.perf_counter()
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            raw_audio_path = getattr(node, "audioPath", None)
            if isinstance(raw_audio_path, str):
                resolved = context.resolve_value(raw_audio_path)
                if resolved is not None:
                    raw_audio_path = resolved
            audio_path = _normalize_file_path(raw_audio_path)

            if not audio_path:
                raise ValueError(i18n_t("errors.audio_path_cannot_be_empty"))
            if not os.path.exists(audio_path):
                raise FileNotFoundError(f"Audio file not found: {audio_path}")
            if not os.path.isfile(audio_path):
                raise ValueError(i18n_t("errors.audio_path_must_be_a_file", detail=audio_path))

            raw_output_path = getattr(node, "outputAudioPath", None)
            if isinstance(raw_output_path, str):
                resolved = context.resolve_value(raw_output_path)
                if resolved is not None:
                    raw_output_path = resolved
            output_audio_path_raw = _normalize_file_path(raw_output_path) or ""

            raw_fmt = getattr(node, "outputAudioFormat", None)
            if isinstance(raw_fmt, str):
                resolved = context.resolve_value(raw_fmt)
                if resolved is not None:
                    raw_fmt = resolved
            fmt_from_param = _normalize_format(raw_fmt)

            fmt_from_path = _output_format_from_path(output_audio_path_raw) if output_audio_path_raw else None
            output_audio_format = fmt_from_param or fmt_from_path or "mp3"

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

            input_base = _safe_filename(os.path.splitext(os.path.basename(audio_path))[0] or "audio")

            output_audio_path = ""
            if not output_audio_path_raw:
                from services.configService.configService import get_default_audios_path

                output_audio_path = os.path.join(
                    get_default_audios_path(),
                    "audioTranscodeNodes",
                    str(node.id),
                    f"{input_base}.{output_audio_format}",
                )
            else:
                if _is_dir_like(output_audio_path_raw):
                    output_audio_path = os.path.join(output_audio_path_raw, f"{input_base}.{output_audio_format}")
                else:
                    if fmt_from_param:
                        output_audio_path = output_audio_path_raw
                        if not _has_ext(output_audio_path):
                            output_audio_path = _replace_ext(output_audio_path, output_audio_format)
                    else:
                        output_audio_path = output_audio_path_raw
                        if not _has_ext(output_audio_path):
                            output_audio_path = _replace_ext(output_audio_path, output_audio_format)

            output_audio_path = os.path.normpath(output_audio_path)
            os.makedirs(os.path.dirname(output_audio_path), exist_ok=True)

            if os.path.normcase(os.path.abspath(output_audio_path)) == os.path.normcase(os.path.abspath(audio_path)):
                raise ValueError(i18n_t("errors.output_audio_path_must_differ_from_the_audio_pat"))

            ffmpeg_path = await asyncio.to_thread(_find_ffmpeg)
            if not ffmpeg_path or not os.path.exists(ffmpeg_path):
                raise RuntimeError(i18n_t("errors.ffmpeg_is_not_available"))

            cmd = [
                ffmpeg_path,
                "-y",
                "-hide_banner",
                "-nostats",
                "-loglevel",
                "error",
                "-i",
                audio_path,
                "-vn",
            ]

            if volume is not None:
                cmd += ["-af", f"volume={float(volume) / 100.0}"]

            if fmt_from_param:
                cmd += ["-f", output_audio_format]

            if output_audio_format == "mp3":
                cmd += ["-c:a", "libmp3lame"]
            elif output_audio_format == "aac":
                cmd += ["-c:a", "aac"]
            elif output_audio_format == "flac":
                cmd += ["-c:a", "flac"]

            cmd.append(output_audio_path)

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
                "audioPath": audio_path,
                "outputAudioPath": output_audio_path,
                "outputAudioFormat": output_audio_format,
                "volume": volume,
                "timeUsedMs": time_used_ms,
            }

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

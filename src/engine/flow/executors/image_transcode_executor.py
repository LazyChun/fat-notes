import asyncio
import json
import os
import shutil
import subprocess
import time
from typing import Any, Dict, Optional, TYPE_CHECKING, Tuple
from urllib.parse import urlparse, unquote
from urllib.request import url2pathname

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ImageTranscodeNode


def _safe_filename(name: str) -> str:
    s = (name or "").strip()
    if not s:
        return "image"
    bad = '<>:"/\\|?*\n\r\t'
    for ch in bad:
        s = s.replace(ch, "_")
    s = s.strip(". ")
    return s if s else "image"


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


def _find_ffprobe(ffmpeg_path: Optional[str]) -> Optional[str]:
    if ffmpeg_path:
        base_dir = os.path.dirname(os.path.normpath(ffmpeg_path))
        if base_dir:
            candidates = [os.path.join(base_dir, "ffprobe")]
            if os.name == "nt":
                candidates.append(os.path.join(base_dir, "ffprobe.exe"))
            for c in candidates:
                if c and os.path.exists(c):
                    return os.path.normpath(c)

    found = shutil.which("ffprobe")
    if found and os.path.exists(found):
        return os.path.normpath(found)
    if os.name == "nt":
        found_exe = shutil.which("ffprobe.exe")
        if found_exe and os.path.exists(found_exe):
            return os.path.normpath(found_exe)
    return None


def _probe_image_info(ffprobe_path: str, image_path: str) -> Tuple[Optional[int], Optional[int], Optional[str]]:
    try:
        proc = subprocess.run(
            [
                ffprobe_path,
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height,pix_fmt",
                "-of",
                "json",
                image_path,
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        payload = (proc.stdout or "").strip()
        if not payload:
            return None, None, None
        data = json.loads(payload)
        streams = data.get("streams") if isinstance(data, dict) else None
        if not isinstance(streams, list) or not streams:
            return None, None, None
        s0 = streams[0] if isinstance(streams[0], dict) else {}
        w = s0.get("width")
        h = s0.get("height")
        pix = s0.get("pix_fmt")
        width = int(w) if w is not None else None
        height = int(h) if h is not None else None
        pix_fmt = str(pix).strip() if pix is not None else None
        return width, height, pix_fmt
    except Exception:
        return None, None, None


def _clamp_int(v: object, lo: int, hi: int) -> Optional[int]:
    if v is None:
        return None
    try:
        n = int(float(v))
    except Exception:
        return None
    if n < lo:
        return lo
    if n > hi:
        return hi
    return n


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


def _map_quality_to_qv(quality_0_100: int) -> int:
    q = max(0, min(100, int(quality_0_100)))
    return int(round(31 - (q / 100.0) * 29))


def _escape_filter_color(s: str) -> str:
    v = (s or "").strip()
    if not v:
        return "black"
    return v.replace(":", "\\:")


class ImageTranscodeExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "imageTranscode"

    def validate(self, node: "ImageTranscodeNode") -> ValidationResult:
        errors = []
        raw_delay = getattr(node, "delayAfterAction", 0)
        try:
            delay_ms = int(raw_delay or 0)
            if delay_ms < 0:
                errors.append("delayAfterAction must be >= 0")
        except Exception:
            errors.append(f"Invalid delayAfterAction: {raw_delay}")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "ImageTranscodeNode", context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.perf_counter()
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            raw_image_path = getattr(node, "imagePath", None)
            if isinstance(raw_image_path, str):
                resolved = context.resolve_value(raw_image_path)
                if resolved is not None:
                    raw_image_path = resolved
            image_path = _normalize_file_path(raw_image_path)

            if not image_path:
                raise ValueError(i18n_t("errors.image_path_cannot_be_empty"))
            if not os.path.exists(image_path):
                raise FileNotFoundError(f"Image file not found: {image_path}")
            if not os.path.isfile(image_path):
                raise ValueError(i18n_t("errors.image_path_must_be_a_file", detail=image_path))

            raw_output_path = getattr(node, "outputImagePath", None)
            if isinstance(raw_output_path, str):
                resolved = context.resolve_value(raw_output_path)
                if resolved is not None:
                    raw_output_path = resolved
            output_image_path_raw = _normalize_file_path(raw_output_path) or ""

            raw_fmt = getattr(node, "outputImageFormat", None)
            if isinstance(raw_fmt, str):
                resolved = context.resolve_value(raw_fmt)
                if resolved is not None:
                    raw_fmt = resolved
            fmt_from_param = _normalize_format(raw_fmt)

            fmt_from_path = _output_format_from_path(output_image_path_raw) if output_image_path_raw else None
            output_image_format = fmt_from_param or fmt_from_path or "jpg"

            raw_q = getattr(node, "qualityOrCompression", None)
            if isinstance(raw_q, str):
                resolved = context.resolve_value(raw_q)
                if resolved is not None:
                    raw_q = resolved

            raw_w = getattr(node, "width", None)
            if isinstance(raw_w, str):
                resolved = context.resolve_value(raw_w)
                if resolved is not None:
                    raw_w = resolved

            raw_h = getattr(node, "height", None)
            if isinstance(raw_h, str):
                resolved = context.resolve_value(raw_h)
                if resolved is not None:
                    raw_h = resolved

            resize_mode_raw = getattr(node, "resizeMode", None)
            if isinstance(resize_mode_raw, str):
                resolved = context.resolve_value(resize_mode_raw)
                if resolved is not None:
                    resize_mode_raw = resolved
            resize_mode = str(resize_mode_raw or "cover").strip() or "cover"
            if resize_mode not in ("cover", "contain", "scale"):
                resize_mode = "cover"

            raw_bg = getattr(node, "background", None)
            if isinstance(raw_bg, str):
                resolved = context.resolve_value(raw_bg)
                if resolved is not None:
                    raw_bg = resolved
            background = str(raw_bg).strip() if raw_bg is not None else ""

            color_mode_raw = getattr(node, "colorMode", None)
            if isinstance(color_mode_raw, str):
                resolved = context.resolve_value(color_mode_raw)
                if resolved is not None:
                    color_mode_raw = resolved
            color_mode = str(color_mode_raw or "rgb").strip() or "rgb"
            if color_mode not in ("rgb", "rgba", "grayscale"):
                color_mode = "rgb"

            raw_opt = getattr(node, "optimize", None)
            if isinstance(raw_opt, str):
                resolved = context.resolve_value(raw_opt)
                if resolved is not None:
                    raw_opt = resolved
            optimize = _coerce_bool(raw_opt, False)

            ffmpeg_path = await asyncio.to_thread(_find_ffmpeg)
            if not ffmpeg_path or not os.path.exists(ffmpeg_path):
                raise RuntimeError(i18n_t("errors.ffmpeg_is_not_available"))
            ffprobe_path = await asyncio.to_thread(_find_ffprobe, ffmpeg_path)

            src_w: Optional[int] = None
            src_h: Optional[int] = None
            pix_fmt: Optional[str] = None
            if ffprobe_path and os.path.exists(ffprobe_path):
                src_w, src_h, pix_fmt = await asyncio.to_thread(_probe_image_info, ffprobe_path, image_path)

            has_alpha = False
            if pix_fmt:
                low = pix_fmt.lower()
                has_alpha = "a" in low and low not in ("gray", "gray8", "gray16")

            width = _clamp_int(raw_w, 1, 100000)
            height = _clamp_int(raw_h, 1, 100000)

            if width is None and height is None:
                if src_w and src_h:
                    width = int(src_w)
                    height = int(src_h)
            elif width is not None and height is None:
                if src_w and src_h and src_w > 0:
                    height = max(1, int(round(src_h * (width / float(src_w)))))
                else:
                    height = width
            elif height is not None and width is None:
                if src_w and src_h and src_h > 0:
                    width = max(1, int(round(src_w * (height / float(src_h)))))
                else:
                    width = height

            input_base = _safe_filename(os.path.splitext(os.path.basename(image_path))[0] or "image")

            output_image_path = ""
            if not output_image_path_raw:
                from services.configService.configService import get_default_images_path

                output_image_path = os.path.join(
                    get_default_images_path(),
                    "imageTranscodeNodes",
                    str(node.id),
                    f"{input_base}.{output_image_format}",
                )
            else:
                if _is_dir_like(output_image_path_raw):
                    output_image_path = os.path.join(output_image_path_raw, f"{input_base}.{output_image_format}")
                else:
                    output_image_path = output_image_path_raw
                    if not _has_ext(output_image_path):
                        output_image_path = _replace_ext(output_image_path, output_image_format)
                    elif fmt_from_param:
                        output_image_path = _replace_ext(output_image_path, output_image_format)

            output_image_path = os.path.normpath(output_image_path)
            os.makedirs(os.path.dirname(output_image_path), exist_ok=True)

            if os.path.normcase(os.path.abspath(output_image_path)) == os.path.normcase(os.path.abspath(image_path)):
                raise ValueError(i18n_t("errors.output_image_path_must_differ_from_the_image_pat"))

            out_fmt = (output_image_format or "").strip().lower()
            supports_alpha = out_fmt in ("png", "webp", "tif", "tiff")

            need_no_alpha = (color_mode != "rgba") or (not supports_alpha)
            composite_bg = bool(background.strip()) and has_alpha and need_no_alpha and (width is not None and height is not None)

            pad_color = _escape_filter_color(background.strip() or "black")

            filters = ""
            if width is not None and height is not None:
                if resize_mode == "cover":
                    filters = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}"
                elif resize_mode == "contain":
                    filters = (
                        f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
                        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color={pad_color}"
                    )
                else:
                    filters = f"scale={width}:{height}"

            final_fmt_filter = ""
            if color_mode == "grayscale":
                final_fmt_filter = "format=gray"
            elif color_mode == "rgba" and supports_alpha:
                final_fmt_filter = "format=rgba"
            else:
                final_fmt_filter = "format=rgb24"

            cmd = [
                ffmpeg_path,
                "-y",
                "-hide_banner",
                "-nostats",
                "-loglevel",
                "error",
                "-i",
                image_path,
                "-an",
                "-frames:v",
                "1",
            ]

            if composite_bg:
                chain = filters
                if chain:
                    chain = chain + ",format=rgba"
                else:
                    chain = "format=rgba"
                filter_complex = (
                    f"[0:v]{chain}[v];"
                    f"color=c={pad_color}:s={width}x{height}[bg];"
                    f"[bg][v]overlay=0:0:format=auto,{final_fmt_filter}[out]"
                )
                cmd += ["-filter_complex", filter_complex, "-map", "[out]"]
            else:
                chain_parts = [p for p in [filters, final_fmt_filter] if p]
                if chain_parts:
                    cmd += ["-vf", ",".join(chain_parts)]

            q_or_c = None
            if out_fmt == "png":
                comp = _clamp_int(raw_q, 0, 9) if raw_q is not None else None
                if comp is None and optimize:
                    comp = 9
                if comp is not None:
                    q_or_c = int(comp)
                    cmd += ["-compression_level", str(int(comp))]
            else:
                qual = _clamp_int(raw_q, 0, 100) if raw_q is not None else None
                if qual is not None:
                    q_or_c = int(qual)
                    cmd += ["-q:v", str(_map_quality_to_qv(int(qual)))]

            if optimize and out_fmt in ("jpg", "jpeg"):
                cmd += ["-progressive", "1"]
            if optimize and out_fmt == "webp":
                cmd += ["-compression_level", "6"]

            cmd.append(output_image_path)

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
                "imagePath": image_path,
                "outputImagePath": output_image_path,
                "outputImageFormat": output_image_format,
                "qualityOrCompression": q_or_c,
                "width": width,
                "height": height,
                "resizeMode": resize_mode,
                "background": background or None,
                "colorMode": color_mode,
                "optimize": optimize,
                "timeUsedMs": time_used_ms,
            }

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

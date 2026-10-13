# -*- coding: utf-8 -*-
"""
宿主 ffmpeg 接口 —— 供子插件（bespoke plugin backend）通过 hostCall 使用。

对外能力（在 pluginBackendService._invoke_host_api 中分派）：
- get_paths(): 解析宿主自带 / 系统安装的 ffmpeg / ffprobe / ffplay 路径（复用 pluginService）
- probe(path): 用 ffprobe 探测媒体元信息（时长 / 分辨率 / 编码等）
- convert(params): 执行受控的 ffmpeg 转码，支持进度文件与进程注册（可被 kill）
- kill(proc_key): 终止指定转码进程

安全边界：
- convert 只允许本地文件输入 / 本地文件输出；参数令牌禁止 URL 协议与控制字符，
  禁止额外 -i（防止注入第二个输入源）。
- 转码进程由 procKey 注册到运行表，插件可在需要时 kill。
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time
from typing import Any, Dict, List, Optional

_CREATE_NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0

# 运行中的转码进程注册表：procKey -> subprocess.Popen
_running: Dict[str, subprocess.Popen] = {}
_running_lock = threading.RLock()

_PROGRESS_INTERVAL_S = 0.4


def _lazy_paths() -> Dict[str, Optional[str]]:
    """解析宿主 ffmpeg 路径（复用 pluginService 的安装 / 缓存逻辑）。"""
    from services import pluginService

    return pluginService.ensure_ffmpeg_installed()


def get_paths() -> Dict[str, Any]:
    """返回宿主 ffmpeg / ffprobe / ffplay 路径与版本。"""
    paths = _lazy_paths()
    ffmpeg_path = paths.get("ffmpegPath")
    version = None
    if ffmpeg_path and os.path.isfile(ffmpeg_path):
        try:
            proc = subprocess.run(
                [ffmpeg_path, "-version"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=15,
                creationflags=_CREATE_NO_WINDOW,
            )
            if proc.returncode == 0:
                version = (proc.stdout or "").strip().splitlines()[0] if (proc.stdout or "").strip() else None
        except Exception:
            version = None
    return {
        "ffmpegPath": paths.get("ffmpegPath"),
        "ffprobePath": paths.get("ffprobePath"),
        "ffplayPath": paths.get("ffplayPath"),
        "version": version,
        "ready": bool(ffmpeg_path and os.path.isfile(ffmpeg_path)),
    }


def _validate_args(args: Any) -> List[str]:
    """校验并归一化 ffmpeg 附加参数（仅允许普通本地转码选项）。"""
    if args is None:
        return []
    if not isinstance(args, (list, tuple)):
        raise ValueError("args 必须是数组")
    out: List[str] = []
    for raw in args:
        token = str(raw).strip()
        if not token:
            continue
        if "://" in token or "\x00" in token:
            raise ValueError(f"非法参数令牌: {token!r}（不允许协议 / 控制字符）")
        if token == "-i":
            raise ValueError("不允许额外 -i 输入参数（转换仅接受单输入）")
        out.append(token)
    return out


def _summarize_probe(data: Dict[str, Any]) -> Dict[str, Any]:
    """把 ffprobe 原始 JSON 压缩成前端友好的摘要。"""
    fmt = data.get("format") or {}
    streams = data.get("streams") or []
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    summary: Dict[str, Any] = {
        "formatName": fmt.get("format_long_name") or fmt.get("format_name"),
        "durationMs": None,
        "sizeBytes": fmt.get("size"),
        "bitrate": fmt.get("bit_rate"),
        "video": None,
        "audio": None,
    }
    try:
        duration = float(fmt.get("duration") or 0)
        if duration > 0:
            summary["durationMs"] = int(duration * 1000)
    except (TypeError, ValueError):
        pass
    if video:
        summary["video"] = {
            "codec": video.get("codec_name"),
            "width": video.get("width"),
            "height": video.get("height"),
            "pixFmt": video.get("pix_fmt"),
            "fps": video.get("avg_frame_rate"),
            "hasAudio": bool(audio),
        }
    if audio:
        summary["audio"] = {
            "codec": audio.get("codec_name"),
            "sampleRate": audio.get("sample_rate"),
            "channels": audio.get("channels"),
        }
    return summary


def probe(path: Any) -> Dict[str, Any]:
    """探测单个媒体文件。path: 本地文件绝对路径。"""
    paths = _lazy_paths()
    ffprobe = paths.get("ffprobePath")
    if not ffprobe or not os.path.isfile(ffprobe):
        raise RuntimeError("宿主 ffprobe 不可用，请先在宿主设置中安装 ffmpeg")
    src = os.path.normpath(str(path))
    if not os.path.isfile(src):
        raise ValueError(f"文件不存在: {src}")
    cmd = [
        ffprobe,
        "-v", "error",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        src,
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=60,
        creationflags=_CREATE_NO_WINDOW,
    )
    if proc.returncode != 0:
        detail = (proc.stderr or "").strip() or "ffprobe 失败"
        raise RuntimeError(detail[-2000:])
    try:
        data = json.loads(proc.stdout or "{}")
    except Exception:
        raise RuntimeError("ffprobe 输出解析失败")
    return {
        "path": src,
        "format": data.get("format"),
        "streams": data.get("streams"),
        "summary": _summarize_probe(data),
    }


def _read_progress_line(line: str, duration_ms: int, progress_path: str, last_write: List[float]) -> None:
    """解析 -progress pipe:1 的一行输出并落盘进度 JSON（节流写）。"""
    line = line.strip()
    if not line:
        return
    key, _, value = line.partition("=")
    value = value.strip()
    if key == "out_time_us":
        try:
            out_us = int(value)
        except ValueError:
            return
        out_ms = out_us / 1000.0
        percent = None
        if duration_ms and duration_ms > 0:
            percent = round(min(100.0, out_ms / duration_ms * 100.0), 1)
        now = time.time()
        if now - last_write[0] >= _PROGRESS_INTERVAL_S:
            last_write[0] = now
            payload = {"percent": percent, "outTimeMs": int(out_ms), "durationMs": duration_ms}
            _write_progress(progress_path, payload)
    elif key == "speed":
        payload = None
        try:
            payload = {"percent": None, "outTimeMs": None, "durationMs": duration_ms, "speed": value}
        except Exception:
            return
        _write_progress(progress_path, payload)


def _write_progress(progress_path: str, payload: Dict[str, Any]) -> None:
    try:
        folder = os.path.dirname(os.path.abspath(progress_path))
        os.makedirs(folder, exist_ok=True)
        tmp = f"{progress_path}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        os.replace(tmp, progress_path)
    except Exception:
        pass


def convert(params: Any) -> Dict[str, Any]:
    """执行一次 ffmpeg 转码。

    params:
        inputPath:  必填，本地输入文件绝对路径
        outputPath: 必填，本地输出文件绝对路径（目录自动创建）
        args:       可选，额外 ffmpeg 输出选项列表
        progressPath: 可选，进度 JSON 落盘路径（{percent, outTimeMs, speed}）
        durationMs:   可选，输入时长（毫秒），用于换算 percent
        procKey:      可选，进程注册键，可被 kill()
    """
    if not isinstance(params, dict):
        params = {}
    input_path = os.path.normpath(str(params.get("inputPath") or ""))
    output_path = os.path.normpath(str(params.get("outputPath") or ""))
    if not os.path.isfile(input_path):
        raise ValueError(f"输入文件不存在: {input_path}")
    if not output_path:
        raise ValueError("缺少 outputPath")

    args = _validate_args(params.get("args"))
    progress_path = str(params.get("progressPath") or "").strip()
    try:
        duration_ms = int(float(params.get("durationMs") or 0))
    except (TypeError, ValueError):
        duration_ms = 0
    proc_key = str(params.get("procKey") or "").strip()

    paths = _lazy_paths()
    ffmpeg = paths.get("ffmpegPath")
    if not ffmpeg or not os.path.isfile(ffmpeg):
        raise RuntimeError("宿主 ffmpeg 不可用，请先在宿主设置中安装 ffmpeg")

    out_dir = os.path.dirname(os.path.abspath(output_path))
    try:
        os.makedirs(out_dir, exist_ok=True)
    except Exception as e:
        raise ValueError(f"无法创建输出目录: {out_dir} ({e})")

    cmd = [ffmpeg, "-hide_banner", "-nostdin", "-y"]
    if progress_path:
        cmd += ["-progress", "pipe:1", "-nostats"]
    cmd += ["-i", input_path, *args, output_path]

    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE if progress_path else subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        creationflags=_CREATE_NO_WINDOW,
    )
    if proc_key:
        with _running_lock:
            _running[proc_key] = proc

    stderr_tail: List[str] = []
    _stderr_lock = threading.Lock()

    def _drain_stderr() -> None:
        try:
            if proc.stderr is None:
                return
            for line in proc.stderr:
                with _stderr_lock:
                    stderr_tail.append(line.rstrip("\r\n"))
                    if len(stderr_tail) > 40:
                        stderr_tail.pop(0)
        except Exception:
            pass

    stderr_thread = threading.Thread(target=_drain_stderr, daemon=True)
    stderr_thread.start()

    last_write = [0.0]
    try:
        if progress_path and proc.stdout is not None:
            for line in proc.stdout:
                _read_progress_line(line, duration_ms, progress_path, last_write)
        exit_code = proc.wait()
    finally:
        if proc_key:
            with _running_lock:
                _running.pop(proc_key, None)
        if progress_path:
            _write_progress(
                progress_path,
                {"percent": 100.0 if exit_code == 0 else None, "outTimeMs": None, "durationMs": duration_ms, "done": True},
            )
        try:
            if proc.stdout is not None:
                proc.stdout.close()
        except Exception:
            pass
        stderr_thread.join(timeout=3)

    with _stderr_lock:
        stderr_text = "\n".join(stderr_tail)
    ok = exit_code == 0 and os.path.isfile(output_path)
    return {
        "ok": ok,
        "exitCode": exit_code,
        "outputPath": output_path if ok else None,
        "stderr": stderr_text[-2000:],
        "durationMs": duration_ms,
        "outputSize": os.path.getsize(output_path) if ok else None,
    }


def kill(proc_key: Any) -> Dict[str, Any]:
    """按 procKey 终止正在运行的转码进程。"""
    key = str(proc_key or "").strip()
    if not key:
        return {"killed": False, "error": "missing procKey"}
    with _running_lock:
        proc = _running.pop(key, None)
    if proc is None:
        return {"killed": False, "notFound": True}
    if proc.poll() is not None:
        return {"killed": False, "alreadyExited": True, "exitCode": proc.poll()}
    try:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        return {"killed": True, "exitCode": proc.poll()}
    except Exception as e:
        return {"killed": False, "error": str(e)}

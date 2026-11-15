from locales import t as i18n_t
"""
Plugin Backend Service — manages subprocess lifecycle for bespoke plugin backends.

Each plugin that has `backend.enabled: true` in its manifest gets a dedicated
Python subprocess. Communication uses JSON-RPC over stdin/stdout (same pattern
as localPyScripts/wrapper.py).

Directory layout for a plugin with backend:
  extensions/bespokePlugins/{local|remote}/<id>/dist/backend/
    ├── main.py              (entry point)
    ├── plugin_runtime.py    (runtime library)
    ├── requirements.txt     (if depsStrategy="install")
    └── vendor/              (if depsStrategy="vendor", pre-bundled deps)
"""

import atexit
import asyncio
import ctypes
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import uuid
from collections import deque
from typing import Any, Deque, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from d_types import Resp
from services import configService
from utils.apiSecurity import get_api_token

pluginBackendApp = APIRouter()


# ----------------------- Plugin Log Dispatcher -----------------------
# Plugin backends log via `print()` / stderr writes. Those lines are captured
# by the subprocess reader threads and funneled into an in-memory ring buffer
# per plugin. When a FastAPI event loop is available, every new log entry is
# also broadcast to connected clients over the existing /app/msg WebSocket so
# the frontend Output panel receives them in real time.

_MAX_LOGS_PER_PLUGIN = 2000
_log_buffers: Dict[str, Deque[Dict[str, Any]]] = {}
_log_buffer_lock = threading.RLock()
_log_seq = 0
_log_seq_lock = threading.Lock()
_main_loop: Optional[asyncio.AbstractEventLoop] = None
# 实际后端端口（由主进程启动时注入环境变量，端口被占用时会自动切换）
_HOST_API_PORT = configService.get_runtime_server_port()


def set_main_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Register the FastAPI event loop so log broadcasts can be scheduled from
    subprocess reader threads."""
    global _main_loop
    _main_loop = loop


def _next_log_id() -> int:
    global _log_seq
    with _log_seq_lock:
        _log_seq += 1
        return _log_seq


def _emit_log(plugin_id: str, level: str, source: str, message: str) -> None:
    """Append a log entry to the plugin's buffer and best-effort broadcast."""
    entry: Dict[str, Any] = {
        "id": _next_log_id(),
        "pluginId": plugin_id,
        "level": level,
        "source": source,
        "message": message,
        "timestamp": int(time.time() * 1000),
    }
    with _log_buffer_lock:
        buf = _log_buffers.get(plugin_id)
        if buf is None:
            buf = deque(maxlen=_MAX_LOGS_PER_PLUGIN)
            _log_buffers[plugin_id] = buf
        buf.append(entry)

    loop = _main_loop
    if loop is not None and not loop.is_closed():
        try:
            from services.messageService import messageService as _msg

            asyncio.run_coroutine_threadsafe(
                _msg.broadcast({"type": "pluginLog", "entry": entry}),
                loop,
            )
        except Exception:
            # Broadcasting is best-effort; the log is still stored in the buffer
            pass


def get_plugin_logs(plugin_id: str) -> List[Dict[str, Any]]:
    with _log_buffer_lock:
        buf = _log_buffers.get(plugin_id)
        return list(buf) if buf else []


def clear_plugin_logs(plugin_id: str) -> None:
    with _log_buffer_lock:
        buf = _log_buffers.get(plugin_id)
        if buf is not None:
            buf.clear()


# ----------------------- Process Management -----------------------


class PluginBackendProcess:
    """Wraps a subprocess.Popen for a single plugin backend."""

    def __init__(self, plugin_id: str, process: subprocess.Popen, backend_dir: str):
        self.plugin_id = plugin_id
        self.process = process
        self.backend_dir = backend_dir
        self.lock = threading.RLock()
        self._request_counter = 0
        self._pending: Dict[str, threading.Event] = {}
        self._results: Dict[str, Dict[str, Any]] = {}
        self._ready = False
        self._handlers: List[str] = []
        self._reader_thread: Optional[threading.Thread] = None
        self._stderr_thread: Optional[threading.Thread] = None
        self._start_reader()

    def _start_reader(self):
        """Start a background thread to read stdout from the subprocess."""
        self._reader_thread = threading.Thread(
            target=self._read_stdout, daemon=True, name=f"plugin-backend-{self.plugin_id[:8]}"
        )
        self._reader_thread.start()
        self._stderr_thread = threading.Thread(
            target=self._drain_stderr, daemon=True, name=f"plugin-stderr-{self.plugin_id[:8]}"
        )
        self._stderr_thread.start()

    def _read_stdout(self):
        """Read lines from subprocess stdout.

        Lines that parse as JSON-RPC protocol messages (ready signal or a
        response to a pending request) are consumed by the RPC layer. Any
        other output (including plain `print()` calls from the plugin's
        handlers) is forwarded to the plugin log buffer so the Output panel
        can display it.
        """
        try:
            while self.process.poll() is None:
                line = self.process.stdout.readline()
                if not line:
                    break
                raw = line.rstrip("\r\n")
                if not raw.strip():
                    continue

                msg: Optional[Dict[str, Any]] = None
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict):
                        msg = parsed
                except (json.JSONDecodeError, ValueError):
                    msg = None

                is_protocol = False
                if msg is not None:
                    if msg.get("status") == "ready":
                        self._handlers = msg.get("handlers", [])
                        self._ready = True
                        is_protocol = True
                    else:
                        req_id = msg.get("id")
                        if req_id and req_id in self._pending:
                            self._results[req_id] = msg
                            self._pending[req_id].set()
                            is_protocol = True

                if not is_protocol:
                    _emit_log(self.plugin_id, "info", "stdout", raw)
        except Exception:
            pass

    def _drain_stderr(self):
        """Drain stderr and forward every line to the plugin log buffer."""
        try:
            while self.process.poll() is None:
                line = self.process.stderr.readline()
                if not line:
                    break
                text = line.rstrip("\r\n")
                if text.strip():
                    _emit_log(self.plugin_id, "error", "stderr", text)
        except Exception:
            pass

    def is_running(self) -> bool:
        return self.process is not None and self.process.poll() is None

    def wait_ready(self, timeout: float = 10.0) -> bool:
        """Wait for the subprocess to signal readiness."""
        start = time.time()
        while time.time() - start < timeout:
            if self._ready:
                return True
            if not self.is_running():
                return False
            time.sleep(0.1)
        return self._ready

    def invoke(self, handler_name: str, params: Dict[str, Any], timeout: float = 30.0) -> Dict[str, Any]:
        """Send a request to the subprocess and wait for the response."""
        if not self.is_running():
            raise RuntimeError(i18n_t("errors.plugin_backend_process_is_not_running_plugin", detail=self.plugin_id))

        with self.lock:
            self._request_counter += 1
            req_id = f"req-{self._request_counter}-{uuid.uuid4().hex[:6]}"

        event = threading.Event()
        self._pending[req_id] = event

        request = json.dumps({
            "id": req_id,
            "handler": handler_name,
            "params": params or {},
        }) + "\n"

        try:
            self.process.stdin.write(request)
            self.process.stdin.flush()
        except (BrokenPipeError, OSError) as e:
            self._pending.pop(req_id, None)
            raise RuntimeError(i18n_t("errors.failed_to_write_to_plugin_backend", detail=e))

        # Wait for response
        if not event.wait(timeout=timeout):
            self._pending.pop(req_id, None)
            raise TimeoutError(f"Plugin backend handler '{handler_name}' timed out after {timeout}s")

        self._pending.pop(req_id, None)
        result = self._results.pop(req_id, None)
        if result is None:
            raise RuntimeError(i18n_t("errors.no_response_received_from_plugin_backend"))

        return result

    def stop(self):
        """Gracefully stop the subprocess."""
        if not self.is_running():
            return
        try:
            # Try graceful shutdown first
            shutdown_req = json.dumps({
                "id": "shutdown",
                "handler": "__shutdown__",
                "params": {},
            }) + "\n"
            self.process.stdin.write(shutdown_req)
            self.process.stdin.flush()
            self.process.wait(timeout=5)
        except Exception:
            pass

        if self.is_running():
            try:
                self.process.terminate()
                self.process.wait(timeout=3)
            except Exception:
                pass

        if self.is_running():
            try:
                self.process.kill()
            except Exception:
                pass


# Global process registry
_processes: Dict[str, PluginBackendProcess] = {}
_processes_lock = threading.RLock()


# ----------------------- Path Resolution -----------------------


def _dev_plugin_json_candidates(dev_path: str) -> List[str]:
    """devPath 通常指向 dist/（remoteEntry.js 所在），plugin.json 可能在 dist/ 或项目根。"""
    trimmed = dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))
    return [
        os.path.join(dev_path, "plugin.json"),
        os.path.join(os.path.dirname(trimmed), "plugin.json"),
    ]


def _read_json_object(path: str) -> Optional[Dict[str, Any]]:
    if not path or not os.path.isfile(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _manifest_identity_matches(data: Optional[Dict[str, Any]], plugin_id: str) -> bool:
    """Match catalog UUID, plugin.json id, or build code (e.g. fat-browser-use)."""
    if not data or not plugin_id:
        return False
    return (
        str(data.get("id") or "") == plugin_id
        or str(data.get("code") or "") == plugin_id
    )


def _dev_index_entry_matches(item: Dict[str, Any], plugin_id: str, dev_path: str) -> bool:
    """dev 索引条目与插件 ID 匹配。

    索引条目的 id 可能是 UUID（由前端插件系统生成），真正的插件标识在
    code 字段或插件项目自身 plugin.json 的 id 里，三者任一命中即视为匹配。
    """
    if _manifest_identity_matches(item, plugin_id):
        return True
    for mp in _dev_plugin_json_candidates(dev_path):
        data = _read_json_object(mp)
        if _manifest_identity_matches(data, plugin_id):
            return True
    return False


def _backend_dir_candidates(plugin_root: str) -> List[str]:
    return [
        os.path.join(plugin_root, "dist", "backend"),
        os.path.join(plugin_root, "backend"),
    ]


def _find_backend_dir(plugin_root: str) -> Optional[str]:
    for backend_dir in _backend_dir_candidates(plugin_root):
        if os.path.isdir(backend_dir):
            return backend_dir
    return None


def _index_dev_path(plugin_id: str) -> Optional[str]:
    """从工作区插件索引取出 devPath。未安装时也用它定位项目里的 backend。"""
    src_index_path = os.path.join(configService.get_bespoke_plugins_path(), "bespokePlugins.json")
    if not os.path.isfile(src_index_path):
        return None
    try:
        with open(src_index_path, "r", encoding="utf-8") as f:
            src_items = json.load(f)
    except Exception:
        return None
    if not isinstance(src_items, list):
        return None
    for item in src_items:
        if not isinstance(item, dict):
            continue
        dev_path = str(item.get("devPath") or "").strip()
        if not dev_path or not os.path.isdir(dev_path):
            continue
        if _dev_index_entry_matches(item, plugin_id, dev_path):
            return dev_path
    return None


def _backend_dir_from_dev_path(dev_path: str) -> Optional[str]:
    trimmed = dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))
    parent = os.path.dirname(trimmed)
    for root in (parent, dev_path):
        found = _find_backend_dir(root)
        if found:
            return found
    return None


def _enrich_backend_manifest(
    manifest: Optional[Dict[str, Any]], plugin_root: str
) -> Dict[str, Any]:
    """Ensure backend config exists when dist/backend was packed but registry
    plugin.json omitted the backend section (common for host build exports)."""
    data = dict(manifest or {})
    backend = data.get("backend")
    if isinstance(backend, dict) and backend.get("enabled"):
        return data
    backend_dir = _find_backend_dir(plugin_root)
    if not backend_dir or not os.path.isfile(os.path.join(backend_dir, "main.py")):
        return data
    merged = dict(backend) if isinstance(backend, dict) else {}
    merged.setdefault("enabled", True)
    merged.setdefault("entry", "backend/main.py")
    merged.setdefault("depsStrategy", "vendor")
    data["backend"] = merged
    return data


def _iter_installed_plugin_roots() -> List[Tuple[str, str]]:
    """Yield (install_id, plugin_root) for local built and remote installed plugins."""
    ext_root = configService.get_extension_bespoke_plugins_path()
    results: List[Tuple[str, str]] = []
    for kind in ("local", "remote"):
        base = os.path.join(ext_root, kind)
        if not os.path.isdir(base):
            continue
        try:
            names = os.listdir(base)
        except Exception:
            continue
        for name in names:
            root = os.path.join(base, name)
            if os.path.isdir(root):
                results.append((name, root))
    return results


def _resolve_installed_plugin(
    plugin_id: str,
) -> Optional[Tuple[str, str, Dict[str, Any]]]:
    """Resolve plugin_id (UUID / code / plugin.json id) to an installed package.

    Returns (install_id, plugin_root, manifest) or None.

    Catalog installs place packages under remote/<UUID>/ while host bridges
    (pyBackendBridgeService) look up by build code such as fat-browser-use.
    """
    if not plugin_id:
        return None

    # Fast path: folder name equals the requested id
    ext_root = configService.get_extension_bespoke_plugins_path()
    for kind in ("local", "remote"):
        root = os.path.join(ext_root, kind, plugin_id)
        if os.path.isdir(root):
            manifest = _read_json_object(os.path.join(root, "plugin.json")) or {}
            return plugin_id, root, _enrich_backend_manifest(manifest, root)

    # Scan by plugin.json / funcs.json identity (id or code)
    for install_id, root in _iter_installed_plugin_roots():
        for rel in ("plugin.json", os.path.join("dist", "plugin.json"), "funcs.json"):
            data = _read_json_object(os.path.join(root, rel))
            if not _manifest_identity_matches(data, plugin_id):
                continue
            manifest = _read_json_object(os.path.join(root, "plugin.json")) or data or {}
            return install_id, root, _enrich_backend_manifest(manifest, root)
    return None


def _canonical_plugin_id(plugin_id: str) -> str:
    """Map logical id/code to the install directory name used as process key."""
    resolved = _resolve_installed_plugin(plugin_id)
    if resolved:
        return resolved[0]
    return plugin_id


def _get_running_process(plugin_id: str) -> Optional["PluginBackendProcess"]:
    """Find a running backend by install id or any registered alias."""
    canonical = _canonical_plugin_id(plugin_id)
    with _processes_lock:
        for key in (plugin_id, canonical):
            proc = _processes.get(key)
            if proc and proc.is_running():
                return proc
        for candidate in _processes.values():
            if not candidate or not candidate.is_running():
                continue
            if candidate.plugin_id in {plugin_id, canonical}:
                return candidate
    return None


def _get_plugin_backend_dir(plugin_id: str) -> Optional[str]:
    """Resolve the backend directory for a plugin (local built, remote installed, or dev)."""
    # Check dev mode first (via src index)
    src_root = configService.get_bespoke_plugins_path()
    src_index_path = os.path.join(src_root, "bespokePlugins.json")
    if os.path.exists(src_index_path):
        try:
            with open(src_index_path, "r", encoding="utf-8") as f:
                src_items = json.load(f)
            for item in src_items:
                dev_path = item.get("devPath", "")
                if item.get("devMode") and dev_path and os.path.isdir(dev_path):
                    if not _dev_index_entry_matches(item, plugin_id, dev_path):
                        continue
                    # `dev_path` typically points at the plugin's dist/ folder
                    # (where remoteEntry.js lives), but `backend/` lives at the
                    # plugin project root. So look at dev_path AND its parent.
                    candidates = [
                        os.path.join(dev_path, "backend"),
                        os.path.join(
                            os.path.dirname(
                                dev_path.rstrip(os.sep + ("/" if os.sep != "/" else ""))
                            ),
                            "backend",
                        ),
                    ]
                    for backend_dir in candidates:
                        if os.path.isdir(backend_dir):
                            return backend_dir
        except Exception:
            pass

    resolved = _resolve_installed_plugin(plugin_id)
    if resolved:
        return _find_backend_dir(resolved[1])
    dev_path = _index_dev_path(plugin_id)
    if dev_path:
        return _backend_dir_from_dev_path(dev_path)
    return None


def _get_plugin_manifest(plugin_id: str) -> Optional[Dict[str, Any]]:
    """Read plugin manifest to get backend configuration."""
    # Dev mode: read the plugin project's own plugin.json (live)
    src_root = configService.get_bespoke_plugins_path()
    src_index_path = os.path.join(src_root, "bespokePlugins.json")
    if os.path.exists(src_index_path):
        try:
            with open(src_index_path, "r", encoding="utf-8") as f:
                src_items = json.load(f)
            for item in src_items:
                dev_path = item.get("devPath", "")
                if not (item.get("devMode") and dev_path and os.path.isdir(dev_path)):
                    continue
                if not _dev_index_entry_matches(item, plugin_id, dev_path):
                    continue
                manifest_candidates = _dev_plugin_json_candidates(dev_path)
                for mp in manifest_candidates:
                    data = _read_json_object(mp)
                    if data is not None:
                        return data
        except Exception:
            pass

    resolved = _resolve_installed_plugin(plugin_id)
    if resolved:
        return resolved[2]
    dev_path = _index_dev_path(plugin_id)
    if dev_path:
        for mp in _dev_plugin_json_candidates(dev_path):
            data = _read_json_object(mp)
            if data is not None:
                return data
    return None


# ----------------------- Deps Installation -----------------------

_DEPS_MARKER = ".deps_installed"
_DEPS_ERROR_MARKER = ".deps_install_error"
_deps_jobs_lock = threading.Lock()
# plugin_id -> {"status": "installing"|"failed"|"installed", "error": str}
_deps_jobs: Dict[str, Dict[str, Any]] = {}


def _deps_marker_path(backend_dir: str) -> str:
    return os.path.join(backend_dir, _DEPS_MARKER)


def _deps_error_path(backend_dir: str) -> str:
    return os.path.join(backend_dir, _DEPS_ERROR_MARKER)


def _write_deps_error(backend_dir: str, message: str) -> None:
    try:
        with open(_deps_error_path(backend_dir), "w", encoding="utf-8") as f:
            f.write(str(message or "").strip() or "pip install failed")
    except Exception:
        pass


def _clear_deps_error(backend_dir: str) -> None:
    path = _deps_error_path(backend_dir)
    try:
        if os.path.exists(path):
            os.remove(path)
    except Exception:
        pass


def _read_deps_error(backend_dir: str) -> str:
    path = _deps_error_path(backend_dir)
    if not os.path.exists(path):
        return ""
    try:
        with open(path, "r", encoding="utf-8") as f:
            return f.read().strip()
    except Exception:
        return ""


def _shell_quote(value: str) -> str:
    text = str(value or "")
    if sys.platform == "win32":
        return '"' + text.replace('"', '\\"') + '"'
    import shlex

    return shlex.quote(text)


def _requirements_has_deps(req_path: str) -> bool:
    if not os.path.isfile(req_path):
        return False
    try:
        with open(req_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception:
        return False
    return any(
        line.strip() and not line.strip().startswith("#")
        for line in content.splitlines()
    )


def _resolve_deps_timeout(backend_conf: Dict[str, Any]) -> float:
    try:
        timeout_s = float(backend_conf.get("depsTimeoutSeconds") or 120)
    except (TypeError, ValueError):
        timeout_s = 120.0
    if timeout_s <= 0:
        timeout_s = 120.0
    return timeout_s


def _build_pip_cmd(
    backend_dir: str, manifest: Dict[str, Any], *, quiet: bool = True
) -> List[str]:
    backend_conf = manifest.get("backend", {}) or {}
    req_path = os.path.join(backend_dir, "requirements.txt")
    vendor_dir = os.path.join(backend_dir, "vendor")
    python_cmd = shutil.which("python") or shutil.which("python3") or "python"
    pip_cmd = [
        python_cmd,
        "-m",
        "pip",
        "install",
        "-r",
        req_path,
        "--target",
        vendor_dir,
        "--no-compile",
    ]
    if quiet:
        pip_cmd.append("--quiet")

    pip_index_url = str(backend_conf.get("pipIndexUrl") or "").strip()
    if pip_index_url:
        pip_cmd += ["-i", pip_index_url]

    extra_args = backend_conf.get("pipExtraArgs")
    if isinstance(extra_args, (list, tuple)):
        pip_cmd += [str(a) for a in extra_args if str(a).strip()]
    return pip_cmd


def _build_pip_command_text(backend_dir: str, manifest: Dict[str, Any]) -> str:
    """Human-copyable pip command (paths quoted for shells)."""
    cmd = _build_pip_cmd(backend_dir, manifest, quiet=False)
    if len(cmd) < 8:
        return ""
    # Quote file paths (requirements / target); leave flags as-is.
    quoted: List[str] = []
    i = 0
    while i < len(cmd):
        part = cmd[i]
        if part in ("-r", "--target", "-i") and i + 1 < len(cmd):
            quoted.append(part)
            quoted.append(_shell_quote(cmd[i + 1]))
            i += 2
            continue
        quoted.append(part)
        i += 1
    return " ".join(quoted)


def _set_deps_job(plugin_id: str, status: str, error: str = "") -> None:
    with _deps_jobs_lock:
        _deps_jobs[plugin_id] = {
            "status": status,
            "error": str(error or "").strip(),
            "updatedAt": int(time.time() * 1000),
        }


def _get_deps_job(plugin_id: str) -> Optional[Dict[str, Any]]:
    with _deps_jobs_lock:
        job = _deps_jobs.get(plugin_id)
        return dict(job) if isinstance(job, dict) else None


def _clear_deps_job(plugin_id: str) -> None:
    with _deps_jobs_lock:
        _deps_jobs.pop(plugin_id, None)


def get_plugin_deps_status(plugin_id: str) -> Dict[str, Any]:
    """Return deps install status for UI (retry / error / pip command)."""
    pid = (plugin_id or "").strip()
    backend_dir = _get_plugin_backend_dir(pid) if pid else None
    manifest = _get_plugin_manifest(pid) if pid else None
    backend_conf = (manifest or {}).get("backend", {}) or {}
    deps_strategy = str(backend_conf.get("depsStrategy") or "vendor").strip() or "vendor"
    backend_enabled = bool(backend_conf.get("enabled"))

    empty = {
        "pluginId": pid,
        "backendEnabled": backend_enabled,
        "depsStrategy": deps_strategy,
        "applicable": False,
        "status": "n/a",
        "error": "",
        "pipCommand": "",
        "backendDir": backend_dir or "",
    }
    if not pid or not backend_dir or not manifest:
        return empty
    if not backend_enabled or deps_strategy != "install":
        return empty

    req_path = os.path.join(backend_dir, "requirements.txt")
    if not _requirements_has_deps(req_path):
        return {
            **empty,
            "applicable": False,
            "status": "installed" if os.path.exists(_deps_marker_path(backend_dir)) else "n/a",
            "pipCommand": "",
        }

    pip_command = _build_pip_command_text(backend_dir, manifest)
    job = _get_deps_job(pid) or _get_deps_job(_canonical_plugin_id(pid))
    if job and job.get("status") == "installing":
        return {
            **empty,
            "applicable": True,
            "status": "installing",
            "error": str(job.get("error") or ""),
            "pipCommand": pip_command,
        }

    if os.path.exists(_deps_marker_path(backend_dir)):
        return {
            **empty,
            "applicable": True,
            "status": "installed",
            "error": "",
            "pipCommand": pip_command,
        }

    error = _read_deps_error(backend_dir)
    if not error and job and job.get("status") == "failed":
        error = str(job.get("error") or "")

    if error:
        return {
            **empty,
            "applicable": True,
            "status": "failed",
            "error": error,
            "pipCommand": pip_command,
        }

    return {
        **empty,
        "applicable": True,
        "status": "pending",
        "error": "",
        "pipCommand": pip_command,
    }


def retry_plugin_deps_install(plugin_id: str) -> Dict[str, Any]:
    """Kick off a background pip install for depsStrategy=install plugins."""
    pid = (plugin_id or "").strip()
    if not pid:
        raise RuntimeError(i18n_t("errors.pluginid_is_required"))

    status = get_plugin_deps_status(pid)
    if not status.get("applicable"):
        raise RuntimeError(i18n_t("errors.pip_install_failed", detail="depsStrategy is not install"))

    if status.get("status") == "installing":
        return status

    backend_dir = _get_plugin_backend_dir(pid)
    manifest = _get_plugin_manifest(pid) or {}
    if not backend_dir:
        raise RuntimeError(i18n_t("errors.failed_to_start_backend_for_plugin_check_that_ba", detail=pid))

    canonical = _canonical_plugin_id(pid)
    _set_deps_job(pid, "installing")
    if canonical != pid:
        _set_deps_job(canonical, "installing")

    # Force a fresh attempt: drop success marker and previous error.
    marker_path = _deps_marker_path(backend_dir)
    try:
        if os.path.exists(marker_path):
            os.remove(marker_path)
    except Exception:
        pass
    _clear_deps_error(backend_dir)

    def _worker() -> None:
        try:
            _ensure_deps_installed(backend_dir, manifest, force=True)
            _set_deps_job(pid, "installed")
            if canonical != pid:
                _set_deps_job(canonical, "installed")
            # Restart backend so newly installed vendor packages are loaded.
            try:
                stop_plugin_backend(pid)
            except Exception:
                pass
            try:
                start_plugin_backend(pid)
            except Exception as start_err:
                print(
                    f"[pluginBackend] deps installed but restart failed for {pid}: {start_err}",
                    file=sys.stderr,
                )
        except Exception as e:
            err = str(e)
            _write_deps_error(backend_dir, err)
            _set_deps_job(pid, "failed", err)
            if canonical != pid:
                _set_deps_job(canonical, "failed", err)
            print(f"[pluginBackend] retry deps failed for {pid}: {e}", file=sys.stderr)

    threading.Thread(
        target=_worker, name=f"plugin-deps-retry-{canonical}", daemon=True
    ).start()
    return get_plugin_deps_status(pid)


def _frozen_runtime_roots() -> List[str]:
    """PyInstaller 运行时目录。不能传给系统 Python，否则会加载宿主的 DLL。

    只包含 `_MEIPASS` / `_internal`。安装根目录下还有 `extensions/`
    （插件 backend 与 vendor）。把整个安装目录从 PYTHONPATH 剥掉后，
    系统 Python 导入不到 vendor 里的 apscheduler，调度器会静默停用，
    定时任务不再触发。 - By AICode
    """
    roots: List[str] = []
    meipass = os.environ.get("_MEIPASS2") or getattr(sys, "_MEIPASS", None)
    if meipass:
        roots.append(str(meipass))
    if getattr(sys, "frozen", False):
        exe_dir = os.path.dirname(os.path.abspath(sys.executable))
        roots.append(os.path.join(exe_dir, "_internal"))
    unique: List[str] = []
    seen = set()
    for root in roots:
        key = os.path.normcase(os.path.normpath(root))
        if not key or key in seen:
            continue
        seen.add(key)
        unique.append(root)
    return unique


def _frozen_path_exact_drops() -> List[str]:
    """只从 PATH 去掉安装根目录本身，保留其下的 extensions。 - By AICode"""
    if not getattr(sys, "frozen", False):
        return []
    return [os.path.dirname(os.path.abspath(sys.executable))]


def _path_is_under(path: str, root: str) -> bool:
    path_n = os.path.normcase(os.path.normpath(path))
    root_n = os.path.normcase(os.path.normpath(root))
    return path_n == root_n or path_n.startswith(root_n + os.sep)


def _strip_frozen_path_entries(
    value: str,
    roots: List[str],
    exact: Optional[List[str]] = None,
) -> str:
    if not value:
        return value
    exact_keys = {
        os.path.normcase(os.path.normpath(item))
        for item in (exact or [])
        if item
    }
    if not roots and not exact_keys:
        return value
    kept: List[str] = []
    for part in value.split(os.pathsep):
        text = part.strip().strip('"')
        if not text:
            continue
        path_key = os.path.normcase(os.path.normpath(text))
        if path_key in exact_keys:
            continue
        if any(_path_is_under(text, root) for root in roots):
            continue
        kept.append(text)
    return os.pathsep.join(kept)


def _disable_process_timer_throttling(process_handle: int) -> None:
    """关掉插件子进程的 Windows 计时器节流。

    打包程序没有控制台，CREATE_NO_WINDOW 的插件进程会被当成后台进程，
    sleep / wait 可以晚几十分钟，cron 就过点不跑。64 位句柄必须按指针传递。 - By AICode
    """
    if sys.platform != "win32" or not process_handle:
        return
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

        class _ProcessPowerThrottlingState(ctypes.Structure):
            _fields_ = [
                ("Version", ctypes.c_ulong),
                ("ControlMask", ctypes.c_ulong),
                ("StateMask", ctypes.c_ulong),
            ]

        kernel32.SetProcessInformation.argtypes = [
            ctypes.c_void_p,
            ctypes.c_int,
            ctypes.c_void_p,
            ctypes.c_ulong,
        ]
        kernel32.SetProcessInformation.restype = ctypes.c_int
        state = _ProcessPowerThrottlingState(1, 0x1 | 0x4, 0)
        kernel32.SetProcessInformation(
            ctypes.c_void_p(process_handle),
            4,
            ctypes.byref(state),
            ctypes.sizeof(state),
        )
    except Exception:
        pass


def _prepare_plugin_python_env(env: Dict[str, str]) -> Dict[str, str]:
    """给插件子进程准备一个干净的系统 Python 环境。

    安装包是无控制台的 PyInstaller 程序，子进程会继承 `_MEIPASS2`、`_PYI_*`
    以及指向 `_internal` 的 PATH。系统 Python 因此可能加载宿主 DLL。
    另外中文 Windows 的管道默认用 GBK，宿主却按 UTF-8 读。响应里一旦有中文，
    读线程会因 UnicodeDecodeError 退出，调用方一直等到超时，接口返回 504。
    开发环境由调试器注入了 PYTHONIOENCODING=UTF-8，所以同样的插件是正常的。
    """
    prepared = dict(env)
    roots = _frozen_runtime_roots()
    exact = _frozen_path_exact_drops()
    for key in list(prepared):
        if key in {"_MEIPASS2", "PYTHONHOME"} or key.startswith("_PYI_"):
            prepared.pop(key, None)
    if roots or exact:
        prepared["PATH"] = _strip_frozen_path_entries(
            prepared.get("PATH", ""), roots, exact
        )
        if prepared.get("PYTHONPATH"):
            prepared["PYTHONPATH"] = _strip_frozen_path_entries(
                prepared.get("PYTHONPATH", ""), roots, exact
            )
    prepared["PYTHONUTF8"] = "1"
    prepared["PYTHONIOENCODING"] = "utf-8"
    prepared["PYTHONUNBUFFERED"] = "1"
    return prepared


def _ensure_deps_installed(
    backend_dir: str, manifest: Dict[str, Any], *, force: bool = False
) -> None:
    """For 'install' strategy, install dependencies if not already done.

    Manifest options (backend section):
        depsStrategy:      "vendor" (pre-bundled) | "install" (pip on first start)
        depsTimeoutSeconds: pip install timeout, default 120s. Heavy plugins
                            (e.g. fat-ai-base ~1-2GB) need much longer.
        pipIndexUrl:       optional PyPI mirror (e.g. tsinghua) appended as
                            `pip install -i <url>` for weak-network users.
        pipExtraArgs:      optional list of extra pip CLI args.
    """
    backend_conf = manifest.get("backend", {}) or {}
    deps_strategy = backend_conf.get("depsStrategy", "vendor")

    if deps_strategy != "install":
        return

    marker_path = _deps_marker_path(backend_dir)
    if not force and os.path.exists(marker_path):
        return

    req_path = os.path.join(backend_dir, "requirements.txt")
    if not os.path.exists(req_path):
        return

    if not _requirements_has_deps(req_path):
        # No deps to install, mark as done
        with open(marker_path, "w", encoding="utf-8") as f:
            f.write("no-deps")
        _clear_deps_error(backend_dir)
        return

    timeout_s = _resolve_deps_timeout(backend_conf)
    vendor_dir = os.path.join(backend_dir, "vendor")
    os.makedirs(vendor_dir, exist_ok=True)

    pip_cmd = _build_pip_cmd(backend_dir, manifest, quiet=True)

    # pip decodes requirements.txt with the locale codec (GBK on zh-CN
    # Windows) unless UTF-8 mode is forced; non-ASCII comments in a plugin's
    # requirements.txt would crash pip with UnicodeDecodeError.
    pip_env = _prepare_plugin_python_env(dict(os.environ))

    try:
        result = subprocess.run(
            pip_cmd, capture_output=True, text=True, timeout=timeout_s, env=pip_env
        )
        if result.returncode == 0:
            with open(marker_path, "w", encoding="utf-8") as f:
                f.write("installed")
            _clear_deps_error(backend_dir)
        else:
            detail = (result.stderr or result.stdout or "").strip()
            err = i18n_t("errors.pip_install_failed", detail=detail)
            _write_deps_error(backend_dir, err)
            raise RuntimeError(err)
    except subprocess.TimeoutExpired:
        err = i18n_t("errors.pip_install_timed_out", timeout=int(timeout_s))
        _write_deps_error(backend_dir, err)
        raise RuntimeError(err)
    except RuntimeError:
        raise
    except Exception as e:
        err = i18n_t("errors.pip_install_failed", detail=str(e))
        _write_deps_error(backend_dir, err)
        raise RuntimeError(err)


# ----------------------- Host Helpers -----------------------


def _get_plugin_runtime_conf(plugin_id: str) -> Dict[str, Any]:
    try:
        from services.extensionService import bespokePluginService as _bps

        data = _bps.get_bespoke_plugin_conf(plugin_id)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _set_plugin_runtime_conf(
    plugin_id: str, config_data: Dict[str, Any], merge: bool = True
) -> Dict[str, Any]:
    try:
        from services.extensionService import bespokePluginService as _bps

        data = _bps.set_bespoke_plugin_conf(plugin_id, config_data, merge)
        return data if isinstance(data, dict) else {}
    except Exception as e:
        raise RuntimeError(i18n_t("errors.set_plugin_config_failed", detail=e))


def _build_host_context(plugin_id: str) -> Dict[str, Any]:
    return {
        "pluginId": plugin_id,
        "config": _get_plugin_runtime_conf(plugin_id),
        "systemPaths": {
            "configAbsolutePath": configService.config_absolute_path,
            "lastClosedFolder": configService.get_last_closed_folder(),
        },
        "apis": {
            "pluginConfig.get": True,
            "pluginConfig.set": True,
            "system.getPaths": True,
            "system.pickFiles": True,
            "system.pickFolder": True,
            "system.openPath": True,
            "system.saveFile": True,
            "ffmpeg.getPaths": True,
            "ffmpeg.probe": True,
            "ffmpeg.convert": True,
            "ffmpeg.kill": True,
            "dataQuery.execute": True,
            "flow.execute": True,
            "flow.list": True,
            "flow.get": True,
            "ai.chat": True,
            "ai.getModels": True,
            "ai.getSkills": True,
            "ai.getKnowledgeBases": True,
            "dataSource.register": True,
        },
    }


async def _invoke_host_api(plugin_id: str, method: str, params: Optional[Dict[str, Any]]) -> Any:
    method_name = (method or "").strip()
    payload = params if isinstance(params, dict) else {}
    if method_name == "pluginConfig.get":
        return _get_plugin_runtime_conf(plugin_id)
    if method_name == "pluginConfig.set":
        config_data = payload.get("config")
        merge = payload.get("merge", True)
        if not isinstance(config_data, dict):
            config_data = {}
        return _set_plugin_runtime_conf(plugin_id, config_data, bool(merge))
    if method_name == "system.getPaths":
        result = {
            "configAbsolutePath": configService.config_absolute_path,
            "lastClosedFolder": configService.get_last_closed_folder()
        }
        return result
    if method_name == "system.pickFiles":
        from services.dialogService import dialogService as _dlg

        return await asyncio.to_thread(
            _dlg.pick_files,
            bool(payload.get("multiple", True)),
            payload.get("filters"),
        )
    if method_name == "system.pickFolder":
        from services.dialogService import dialogService as _dlg

        return await asyncio.to_thread(_dlg.pick_folder)
    if method_name == "system.openPath":
        from services.dialogService import dialogService as _dlg

        return await asyncio.to_thread(
            _dlg.open_path, payload.get("path"), bool(payload.get("select", False))
        )
    if method_name == "system.saveFile":
        from services.dialogService import dialogService as _dlg

        return await asyncio.to_thread(
            _dlg.save_file,
            payload.get("filename") or "export.txt",
            payload.get("content") or "",
            str(payload.get("encoding") or "utf-8"),
            payload.get("filters"),
        )
    if method_name == "ffmpeg.getPaths":
        from services.ffmpegService import ffmpegService as _ff

        return await asyncio.to_thread(_ff.get_paths)
    if method_name == "ffmpeg.probe":
        from services.ffmpegService import ffmpegService as _ff

        return await asyncio.to_thread(_ff.probe, payload.get("path"))
    if method_name == "ffmpeg.convert":
        from services.ffmpegService import ffmpegService as _ff

        # 转码为长阻塞操作（可能持续数分钟），放入 worker 线程避免卡死事件循环
        return await asyncio.to_thread(_ff.convert, payload)
    if method_name == "ffmpeg.kill":
        from services.ffmpegService import ffmpegService as _ff

        return await asyncio.to_thread(_ff.kill, payload.get("procKey"))
    if method_name == "dataQuery.execute":
        return _invoke_data_query(payload)
    if method_name == "flow.execute":
        return await _invoke_flow_execute(payload)
    if method_name == "flow.list":
        return _invoke_flow_list()
    if method_name == "flow.get":
        return _invoke_flow_get(payload)
    if method_name == "ai.chat":
        return await _invoke_ai_chat(payload)
    if method_name == "ai.getModels":
        return _invoke_ai_get_models()
    if method_name == "ai.getSkills":
        return _invoke_ai_get_skills()
    if method_name == "ai.getKnowledgeBases":
        return _invoke_ai_get_knowledge_bases()
    if method_name == "dataSource.register":
        return _invoke_data_source_register(payload)
    raise RuntimeError(i18n_t("errors.unsupported_host_api", detail=method_name))


def _invoke_flow_list() -> List[Dict[str, Any]]:
    """宿主侧列出 Flow 摘要 — 供插件后端通过 hostCall 获取 flow 清单。

    复用 flowService.get_flows() 读取已保存的 flow 配置列表，
    仅返回 dict 条目（插件侧一般只消费 id/name/description）。
    """
    from services.flowService import flowService as _fs

    flows = _fs.get_flows() or []
    return [f for f in flows if isinstance(f, dict)]


def _invoke_flow_get(payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """宿主侧按 id 加载完整 Flow — 供插件后端校验绑定与预览。

    入参：flowId（或 id）。不存在时返回 null（与前端 sdk.flow.get 对齐）。
    """
    from services.flowService import flowService as _fs

    flow_id = str(payload.get("flowId") or payload.get("id") or "").strip()
    if not flow_id:
        return None
    flow = _fs._load_flow_by_id(flow_id)
    return flow if isinstance(flow, dict) else None


def _invoke_ai_get_models() -> List[Dict[str, Any]]:
    """宿主侧列出 AI 模型（脱敏）— 供插件后端通过 hostCall 获取模型清单。

    与前端 sdk.ai.getModels 的 sanitizeModel 对齐：剥离 apiKey，
    插件只能通过 ai.chat 间接使用模型，不直接接触密钥。
    """
    from services.aiService import aiService as _ai

    conf = _ai._load_conf()
    models = conf.get("models", []) or []
    sanitized: List[Dict[str, Any]] = []
    for m in models:
        if not isinstance(m, dict):
            continue
        sanitized.append(
            {
                "id": str(m.get("id") or ""),
                "name": str(m.get("name") or ""),
                "model": m.get("model"),
                "url": m.get("url"),
                "supportImages": m.get("supportImages"),
                "isDefault": m.get("isDefault"),
                "apiType": m.get("apiType"),
                "customParams": m.get("customParams")
                if isinstance(m.get("customParams"), dict)
                else None,
            }
        )
    return sanitized


def _invoke_ai_get_skills() -> List[Dict[str, Any]]:
    """宿主侧列出 AI Skills（脱敏）— 供插件后端通过 hostCall 获取技能清单。"""
    from services.aiService import aiService as _ai

    conf = _ai._load_conf()
    skills = _ai._with_effective_skill_path(conf.get("skills", []) or [])
    sanitized: List[Dict[str, Any]] = []
    for s in skills:
        if not isinstance(s, dict):
            continue
        sanitized.append(
            {
                "id": str(s.get("id") or ""),
                "name": s.get("name"),
                "description": s.get("description"),
                "icon": s.get("icon"),
                "tags": s.get("tags"),
                "langs": s.get("langs"),
                "enable": s.get("enable"),
                "createdAt": s.get("createdAt"),
                "updatedAt": s.get("updatedAt"),
            }
        )
    return sanitized


def _invoke_ai_get_knowledge_bases() -> List[Dict[str, Any]]:
    """宿主侧列出知识库摘要（脱敏）— 不返回 embedding apiKey / 内部路径细节。"""
    from services.knowledgeBaseService.knowledgeBaseService import _load_conf as _kb_load_conf

    conf = _kb_load_conf()
    sanitized: List[Dict[str, Any]] = []
    for item in conf.get("knowledgeBases", []) or []:
        if not isinstance(item, dict):
            continue
        sanitized.append(
            {
                "id": str(item.get("id") or ""),
                "name": item.get("name"),
                "description": item.get("description"),
                "visibility": item.get("visibility"),
                "status": item.get("status"),
                "tags": item.get("tags"),
                "createdAt": item.get("createdAt"),
                "updatedAt": item.get("updatedAt"),
            }
        )
    return sanitized


async def _invoke_ai_chat(payload: Dict[str, Any]) -> Dict[str, Any]:
    """宿主侧 AI chat — 供插件后端通过 hostCall 调用宿主 LLM 通道。

    与前端 sdk.ai.chat 完全同通道（复用 aiService.chat），apiKey 由宿主管理。
    入参同 ChatInput：modelId/messages/sysPrompt/skills/toolIds/autoMcp/
    toolChoice/maxIterations；返回 { content, model, toolSteps, iterations, ... }。

    Raises:
        RuntimeError: 入参非法或模型调用失败时抛出，由 api_host_call 统一捕获返回。
    """
    from services.aiService import aiService as _ai

    raw_messages = payload.get("messages")
    if not isinstance(raw_messages, list) or not raw_messages:
        raise RuntimeError(i18n_t("errors.ai_chat_messages_is_required"))
    messages = [
        _ai.ChatMessage(role=str(m.get("role") or "user"), content=str(m.get("content") or ""))
        for m in raw_messages
        if isinstance(m, dict)
    ]
    chat_input = _ai.ChatInput(
        modelId=str(payload.get("modelId") or ""),
        messages=messages,
        sysPrompt=payload.get("sysPrompt") if isinstance(payload.get("sysPrompt"), str) else None,
        skills=payload.get("skills") if isinstance(payload.get("skills"), list) else None,
        toolIds=payload.get("toolIds") if isinstance(payload.get("toolIds"), list) else None,
        autoMcp=payload.get("autoMcp") if isinstance(payload.get("autoMcp"), bool) else None,
        toolChoice=payload.get("toolChoice"),
        maxIterations=payload.get("maxIterations")
        if isinstance(payload.get("maxIterations"), int)
        else None,
    )
    resp = await _ai.chat(chat_input)
    if isinstance(resp, dict):
        if resp.get("isOk") is False:
            raise RuntimeError(str(resp.get("message") or "ai.chat failed"))
        data = resp.get("data")
        return data if isinstance(data, dict) else {"content": data}
    return {"content": resp}


def _invoke_data_source_register(payload: Dict[str, Any]) -> Dict[str, Any]:
    """宿主侧注册插件数据源（幂等）— 供插件后端通过 hostCall 注册固定 id 的数据源。

    设计背景：SDK `dataSource` API 只读，`/app/db/saveDatabaseItem` 会强制测试
    连接且自动生成 id，无法满足插件「数据源 id 固定」的要求（如 fat-stock 的
    `fat-stock-timescale`）。本方法按传入的固定 id 幂等写入：
      1. `databaseSources.json` 已有同 id 数据源 → 按本次 db 配置同步连接
         （name 即 Postgres/Timescale 库名，以及地址、账号、密码），有变化则重建连接池；
         再幂等 upsert 表/列元数据后返回
         {"registered": False, "reason": "exists", "tablesUpdated": ..., "connectionUpdated": ...}；
      2. `dbs/items.json` 无同 id 连接 → 追加 DbItem（使用传入固定 id，不自动生成，
         不强制测试连接——连接可用性由插件后端在调用前自行验证，密码不经前端流转）；
      3. 追加数据源条目 `{ id, name, dbId, tables }`；
      4. 刷新连接池使新连接立即可用。

    入参：
        - dsId: 数据源固定 id（必填）
        - name: 数据源显示名（缺省同 dsId）
        - db:   连接配置 dict（必填），含 id/dbType/name/dbIp/dbPort/dbUsername/dbPassword
        - dbTables: 可选，list[dict]，写入 DbItem.tables，元素形如
          { id, tableName, columns: [{ id, name, dataType, originalDataType? }] }；
          数据源已存在时按 table id 对已有 DbItem.tables 幂等 upsert
          （同 id 替换整表定义含 columns，不同 id 追加）
        - dsTables: 可选，list[dict]，写入数据源条目 tables，元素形如
          { id, name, dbTableId, columns: [{ id, name, dbColumnId, colType?, unit?, precision? }] }；
          数据源已存在时按 table id 对已有数据源条目 tables 幂等 upsert

    Returns:
        {"registered": True, "dsId": ...} 或
        {"registered": False, "reason": "exists", "dsId": ..., "tablesUpdated": ..., "connectionUpdated": ...}

    Raises:
        RuntimeError: 入参缺失时抛出，由 api_host_call 统一捕获返回。
    """
    from services.dbService import dbService as _db
    from services.dsService import dsService as _ds
    from utils import arr as _arr

    def _upsert_tables(target: List[Any], incoming: List[Any]) -> bool:
        """按 table id upsert：同 id 替换整表定义，不同 id 追加。返回是否有变更。"""
        changed = False
        for table in incoming:
            if not isinstance(table, dict):
                continue
            table_id = table.get("id")
            idx = next(
                (i for i, t in enumerate(target) if isinstance(t, dict) and t.get("id") == table_id),
                None,
            )
            if idx is None:
                target.append(table)
                changed = True
            elif target[idx] != table:
                target[idx] = table
                changed = True
        return changed

    ds_id = str(payload.get("dsId") or "").strip()
    ds_name = str(payload.get("name") or ds_id).strip()
    db_conf = payload.get("db") if isinstance(payload.get("db"), dict) else {}
    if not ds_id:
        raise RuntimeError(i18n_t("errors.datasource_register_dsid_is_required"))
    db_id = str(db_conf.get("id") or "").strip()
    db_type = str(db_conf.get("dbType") or "").strip()
    db_name = str(db_conf.get("name") or ds_name).strip()
    if not db_id or not db_type:
        raise RuntimeError(i18n_t("errors.datasource_register_db_id_db_dbtype_are_required"))

    db_tables = payload.get("dbTables")
    db_tables = db_tables if isinstance(db_tables, list) else None
    ds_tables = payload.get("dsTables")
    ds_tables = ds_tables if isinstance(ds_tables, list) else None

    # 连接字段。name 同时是界面名称和 Postgres/Timescale 的库名。
    conn_fields = {
        "dbType": db_type,
        "name": db_name,
        "dbIp": db_conf.get("dbIp"),
        "dbPort": str(db_conf.get("dbPort") or ""),
        "dbUsername": db_conf.get("dbUsername"),
        "dbPassword": db_conf.get("dbPassword"),
    }

    def _sync_connection(existing_db: Dict[str, Any]) -> bool:
        changed = False
        for key, value in conn_fields.items():
            current = existing_db.get(key)
            if key == "dbPort" and current is not None:
                current = str(current)
            if current != value:
                existing_db[key] = value
                changed = True
        return changed

    # 1. 同 id 数据源已存在 → 同步连接配置，再幂等 upsert 表/列元数据
    ds_items = _ds.get_ds_items() or []
    existing_ds = _arr.find(ds_items, lambda d: isinstance(d, dict) and d.get("id") == ds_id)
    if existing_ds is not None:
        tables_updated = False
        connection_updated = False
        db_items = _db.get_database_items() or []
        existing_db = _arr.find(db_items, lambda d: isinstance(d, dict) and d.get("id") == db_id)
        if existing_db is None:
            db_items.append({
                "id": db_id,
                "enable": True,
                "sqlite3Id": None,
                "tables": db_tables or [],
                **conn_fields,
            })
            connection_updated = True
        else:
            if _sync_connection(existing_db):
                connection_updated = True
            if db_tables:
                if not isinstance(existing_db.get("tables"), list):
                    existing_db["tables"] = []
                if _upsert_tables(existing_db["tables"], db_tables):
                    tables_updated = True
        if connection_updated or tables_updated:
            _db.save_data_items(db_items)
        if connection_updated:
            _db.drop_db_pool(db_id)
            _db.refresh_db_pool()
        if ds_tables:
            if not isinstance(existing_ds.get("tables"), list):
                existing_ds["tables"] = []
            if _upsert_tables(existing_ds["tables"], ds_tables):
                _ds.save_ds_items(ds_items)
                tables_updated = True
        return {
            "registered": False,
            "reason": "exists",
            "dsId": ds_id,
            "tablesUpdated": tables_updated,
            "connectionUpdated": connection_updated,
        }

    # 2. 同 id 连接不存在 → 追加（固定 id，不自动生成）
    db_items = _db.get_database_items() or []
    if _arr.find(db_items, lambda d: d.get("id") == db_id) is None:
        db_items.append({
            "id": db_id,
            "dbType": db_type,
            "name": db_name,
            "enable": True,
            "dbIp": db_conf.get("dbIp"),
            "dbPort": str(db_conf.get("dbPort") or ""),
            "dbUsername": db_conf.get("dbUsername"),
            "dbPassword": db_conf.get("dbPassword"),
            "sqlite3Id": None,
            "tables": db_tables or [],
        })
        _db.save_data_items(db_items)

    # 3. 追加数据源条目
    ds_items.append({"id": ds_id, "name": ds_name, "dbId": db_id, "tables": ds_tables or []})
    _ds.save_ds_items(ds_items)

    # 4. 刷新连接池，新连接立即可用
    _db.refresh_db_pool()
    return {"registered": True, "dsId": ds_id}


async def _invoke_flow_execute(payload: Dict[str, Any]) -> Dict[str, Any]:
    """宿主侧执行 Flow — 供插件后端通过 hostCall 触发工作流执行。

    与 /app/flow/execute 行为一致，复用 flowService 的解析与引擎构造逻辑。

    支持的入参字段：
        - flow: Flow dict（优先）
        - flowId: 已保存的 flow id（未传 flow 时使用）
        - inputs: 传给 Flow 开始节点的输入 dict
        - context: inputs 的别名（fat-monitor 触发行为/Agent 调用约定，
          告警上下文作为输入传入 Flow）

    Returns:
        与 /app/flow/execute 一致的结果 dict
        （session_id/success/outputs/error/duration_ms/execution_path）。

    Raises:
        RuntimeError: flow 缺失或执行异常时包装抛出，由 api_host_call
            统一捕获返回给调用方。
    """
    import logging as _logging
    from c_types import Flow as _Flow
    from services.flowService import flowService as _fs

    _log = _logging.getLogger("fat-notes.pluginBackend.flowExecute")

    try:
        flow_dict = _fs._resolve_flow_dict(payload.get("flowId"), payload.get("flow"))
        if not flow_dict:
            raise RuntimeError(i18n_t("errors.flow_execute_flow_not_found"))

        _fs._migrate_flow_asr_audio_oss_path(flow_dict)

        inputs = payload.get("inputs")
        if not isinstance(inputs, dict):
            context = payload.get("context")
            inputs = context if isinstance(context, dict) else {}

        flow = _Flow.Flow(**flow_dict)
        engine = _fs._build_flow_engine()
        result = await engine.execute(flow, inputs=inputs)
        _log.info(
            "flow.execute 完成: success=%s, duration_ms=%s",
            result.success, result.duration_ms,
        )
        return {
            "session_id": result.session_id,
            "success": result.success,
            "outputs": result.outputs,
            "error": result.error,
            "duration_ms": result.duration_ms,
            "execution_path": result.execution_path,
        }
    except RuntimeError:
        raise
    except Exception as e:
        _log.exception("flow.execute 执行失败: %s", e)
        raise RuntimeError(
            i18n_t("errors.flow_execute_failed", detail=type(e).__name__, extra=e)
        ) from e


def _invoke_data_query(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    """宿主侧执行数据查询 — 把子插件传入的查询参数转换为
    `QueryInput.FilterParams` 后调用 `queryService.run_query_data`。

    支持的入参字段（与 fat-monitor 的 hostQueryService.run_metric_query 约定）：
        - query: 单个 MetricQuery dict（type/queryMode/dbSource/dataConfig/...）
        - queries: MetricQuery dict 列表（与 query 二选一，queries 优先）
        - startTime / endTime: "YYYY-MM-DD HH:mm:ss" 字符串（本地时间，
          与 /app/query/getData 接口一致）。若未提供则尝试用 from/to
          （ISO 8601）转换；仍缺失则使用当前时刻前 5 分钟作为窗口。
        - interval / intervalUnit / maxDataPoints: 可选，透传给 FilterParams。

    Returns:
        与 /app/query/getData 一致的 List[dict]（每个 dict 是 QueryData）。

    Raises:
        RuntimeError: 任何输入校验或执行异常都包装为 RuntimeError，
            由 api_host_call 统一捕获并返回给调用方，避免 worker 异常
            退出导致连接被关闭。
    """
    import logging as _logging
    from datetime import datetime, timezone, timedelta
    from services.queryService import queryService as _qs
    from d_types import QueryInput

    _log = _logging.getLogger("fat-notes.pluginBackend.dataQuery")

    try:
        # 组装 queries 列表
        queries_raw = payload.get("queries")
        if not isinstance(queries_raw, list):
            single = payload.get("query")
            queries_raw = [single] if isinstance(single, dict) else []
        if not queries_raw:
            _log.info("dataQuery.execute 入参无 queries，返回空列表")
            return []

        # 转为 QueryInput.Query 实例（pydantic 会做字段校验）
        queries: List[QueryInput.Query] = []
        for q in queries_raw:
            if not isinstance(q, dict):
                continue
            # 兜底：MetricQueryConfig 没有强制 show 字段时默认 True，
            # 否则 run_query_data 会被 show=False 过滤掉
            q_dict = dict(q)
            if "show" not in q_dict:
                q_dict["show"] = True
            # 兼容旧协议：旧数据用 name 字段作为查询引用标识（A/B/C），
            # 新协议为 refId。缺少 refId 时用 name 补齐
            if not q_dict.get("refId") and q_dict.get("name"):
                q_dict["refId"] = q_dict["name"]
            try:
                queries.append(QueryInput.Query(**q_dict))
            except Exception as e:
                # 把 pydantic ValidationError 等异常包装为 RuntimeError，
                # 附带出错的 query 项内容，便于子插件诊断
                raise RuntimeError(
                    f"invalid query item {q!r}: {type(e).__name__}: {e}"
                ) from e

        # 解析时间范围 — 优先 startTime/endTime（已是本地时间格式字符串）
        start_time = _coerce_query_time_str(
            payload.get("startTime"), payload.get("from")
        )
        end_time = _coerce_query_time_str(
            payload.get("endTime"), payload.get("to")
        )

        filter_params = QueryInput.FilterParams(
            queries=queries,
            startTime=start_time,
            endTime=end_time,
            interval=payload.get("interval"),
            maxDataPoints=payload.get("maxDataPoints"),
            intervalUnit=payload.get("intervalUnit"),
        )
        _log.info(
            "dataQuery.execute 执行查询: queries=%d, startTime=%s, endTime=%s",
            len(queries), start_time, end_time,
        )
        result = _qs.run_query_data(filter_params)
        _log.info(
            "dataQuery.execute 完成: 返回 %d 条 QueryData",
            len(result) if isinstance(result, list) else 0,
        )
        return result
    except RuntimeError:
        # 已经是包装好的错误，直接抛出
        raise
    except Exception as e:
        # 兜底：捕获所有其他异常（如 run_query_data 内部错误），
        # 包装为 RuntimeError 让 api_host_call 能正确返回 400
        _log.exception("dataQuery.execute 执行失败: %s", e)
        raise RuntimeError(
            i18n_t("errors.dataquery_execute_failed", detail=type(e).__name__, extra=e)
        ) from e


def _coerce_query_time_str(
    primary: Optional[str], fallback: Optional[str]
) -> str:
    """把时间参数归一化为 fat-notes 查询接口使用的
    "YYYY-MM-DD HH:mm:ss"（本地时间）字符串。

    优先级：
    1. primary（若非空）：若已是 "YYYY-MM-DD HH:mm:ss" 形式则原样返回，
       否则尝试按 ISO 8601 解析后转本地时间。
    2. fallback（ISO 8601 字符串）：解析后转本地时间。
    3. 兜底：当前时刻前 5 分钟。
    """
    from datetime import datetime, timezone, timedelta

    fmt = "%Y-%m-%d %H:%M:%S"
    if primary and isinstance(primary, str) and primary.strip():
        s = primary.strip()
        # 已经是目标格式：直接返回
        try:
            datetime.strptime(s, fmt)
            return s
        except ValueError:
            pass
        # 尝试 ISO 8601 解析
        try:
            dt = _parse_iso_to_local(s)
            if dt is not None:
                return dt.strftime(fmt)
        except Exception:
            pass
    if fallback and isinstance(fallback, str) and fallback.strip():
        try:
            dt = _parse_iso_to_local(fallback.strip())
            if dt is not None:
                return dt.strftime(fmt)
        except Exception:
            pass
    # 兜底：当前时刻前 5 分钟
    now_local = datetime.now()
    return (now_local - timedelta(minutes=5)).strftime(fmt)


def _parse_iso_to_local(iso_str: str):
    """把 ISO 8601 字符串（可能带时区）解析为本地时区 naive datetime。"""
    from datetime import datetime, timezone

    s = iso_str.strip()
    # 兼容 Z 后缀
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
    except ValueError:
        return None
    if dt.tzinfo is None:
        # 假定为本地时间
        return dt
    # 转换为本地时区后去掉 tzinfo，与 fat-notes 其他模块的 naive 约定一致
    return dt.astimezone().replace(tzinfo=None)



# ----------------------- Start / Stop -----------------------


def start_plugin_backend(plugin_id: str) -> bool:
    """Start the backend process for a plugin. Returns True if started successfully."""
    if not plugin_id:
        return False

    existing = _get_running_process(plugin_id)
    if existing:
        # Ensure both the caller's id and the install id point at the same process
        canonical = _canonical_plugin_id(plugin_id)
        with _processes_lock:
            _processes[plugin_id] = existing
            _processes[canonical] = existing
        return True

    canonical = _canonical_plugin_id(plugin_id)
    backend_dir = _get_plugin_backend_dir(plugin_id)
    if not backend_dir:
        return False

    manifest = _get_plugin_manifest(plugin_id) or {}
    backend_conf = manifest.get("backend", {})
    entry = backend_conf.get("entry", "backend/main.py")

    # The entry path in manifest is relative to plugin root, but we resolved backend_dir
    # So main.py should be directly in backend_dir
    entry_file = os.path.basename(entry) if "/" in entry else entry
    entry_path = os.path.join(backend_dir, entry_file)

    if not os.path.exists(entry_path):
        return False

    # Ensure deps are installed (for "install" strategy)
    backend_conf_for_deps = manifest.get("backend", {}) or {}
    needs_install_job = (
        str(backend_conf_for_deps.get("depsStrategy") or "").strip() == "install"
        and not os.path.exists(_deps_marker_path(backend_dir))
    )
    if needs_install_job:
        _set_deps_job(plugin_id, "installing")
        canonical_for_job = _canonical_plugin_id(plugin_id)
        if canonical_for_job != plugin_id:
            _set_deps_job(canonical_for_job, "installing")
    try:
        _ensure_deps_installed(backend_dir, manifest)
        if needs_install_job:
            _set_deps_job(plugin_id, "installed")
            canonical_for_job = _canonical_plugin_id(plugin_id)
            if canonical_for_job != plugin_id:
                _set_deps_job(canonical_for_job, "installed")
    except Exception as e:
        err = str(e)
        _write_deps_error(backend_dir, err)
        _set_deps_job(plugin_id, "failed", err)
        canonical_for_job = _canonical_plugin_id(plugin_id)
        if canonical_for_job != plugin_id:
            _set_deps_job(canonical_for_job, "failed", err)
        print(f"[pluginBackend] Failed to install deps for {plugin_id}: {e}", file=sys.stderr)
        # Continue anyway — some handlers might not need the missing deps

    # Configure environment
    env = os.environ.copy()
    vendor_dir = os.path.join(backend_dir, "vendor")
    python_path_parts = [backend_dir]
    if os.path.isdir(vendor_dir):
        python_path_parts.append(vendor_dir)

    existing_python_path = env.get("PYTHONPATH", "")
    if existing_python_path:
        python_path_parts.append(existing_python_path)
    env["PYTHONPATH"] = os.pathsep.join(python_path_parts)
    env = _prepare_plugin_python_env(env)
    # Prefer install directory id so hostCall / logs stay aligned with the package
    env["FAT_NOTES_PLUGIN_ID"] = canonical
    env["FAT_NOTES_PLUGIN_HOST_URL"] = f"http://127.0.0.1:{_HOST_API_PORT}"
    # 插件子进程使用独立环境变量读取宿主 API 令牌 - By AICode
    env["FAT_NOTES_API_TOKEN"] = get_api_token()
    # 注入工作区路径，避免插件 backend 在 handler 内再 HTTP 回调拿路径 - AgentCode
    try:
        last_closed = str(configService.get_last_closed_folder() or "").strip()
        if last_closed:
            env["FAT_NOTES_LAST_CLOSED_FOLDER"] = last_closed
    except Exception:
        pass

    # Spawn subprocess
    python_cmd = shutil.which("python") or shutil.which("python3") or "python"

    creation_flags = 0
    if sys.platform == "win32":
        creation_flags = 0x08000000  # CREATE_NO_WINDOW

    try:
        # -X utf8 / -u 与环境变量双保险：旧插件运行时没有重配 stdio 时也走 UTF-8。
        process = subprocess.Popen(
            [python_cmd, "-X", "utf8", "-u", entry_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            cwd=backend_dir,
            env=env,
            creationflags=creation_flags,
        )
    except Exception as e:
        print(f"[pluginBackend] Failed to start backend for {plugin_id}: {e}", file=sys.stderr)
        return False

    _disable_process_timer_throttling(int(getattr(process, "_handle", 0) or 0))

    proc = PluginBackendProcess(canonical, process, backend_dir)

    # Wait for ready signal
    if not proc.wait_ready(timeout=10):
        proc.stop()
        print(f"[pluginBackend] Backend for {plugin_id} did not become ready within 10s", file=sys.stderr)
        return False

    with _processes_lock:
        # Stop old process if any (under either alias)
        for key in {plugin_id, canonical}:
            old = _processes.get(key)
            if old and old is not proc and old.is_running():
                old.stop()
        _processes[canonical] = proc
        _processes[plugin_id] = proc

    return True


def stop_plugin_backend(plugin_id: str) -> None:
    """Stop the backend process for a plugin."""
    if not plugin_id:
        return
    canonical = _canonical_plugin_id(plugin_id)
    with _processes_lock:
        keys = [k for k, p in list(_processes.items()) if k in {plugin_id, canonical} or (p and p.plugin_id in {plugin_id, canonical})]
        proc = None
        for key in keys:
            candidate = _processes.pop(key, None)
            if candidate and proc is None:
                proc = candidate
            elif candidate and candidate is not proc:
                candidate.stop()
    if proc:
        proc.stop()


def invoke_plugin_handler(
    plugin_id: str, handler_name: str, params: Dict[str, Any], timeout: float = 30.0
) -> Dict[str, Any]:
    """Invoke a handler on the plugin's backend process.

    If the backend process is not currently running (e.g. it was stopped
    by a rebuild, crashed, or was never started because `syncPlugins` skipped
    the plugin for being already loaded in the frontend), try to (re)start it
    on-demand so callers don't have to juggle the lifecycle manually.
    """
    proc = _get_running_process(plugin_id)

    if not proc or not proc.is_running():
        # Drop stale entries so start_plugin_backend does a clean spawn.
        if proc is not None:
            with _processes_lock:
                for key, candidate in list(_processes.items()):
                    if candidate is proc:
                        _processes.pop(key, None)
        if not start_plugin_backend(plugin_id):
            raise RuntimeError(i18n_t("errors.plugin_backend_is_not_running", detail=plugin_id))
        proc = _get_running_process(plugin_id)
        if not proc or not proc.is_running():
            raise RuntimeError(i18n_t("errors.plugin_backend_is_not_running", detail=plugin_id))

    invoke_params = dict(params or {})
    invoke_params.setdefault("__fatHost", _build_host_context(proc.plugin_id or plugin_id))
    return proc.invoke(handler_name, invoke_params, timeout)


def stop_all():
    """Stop all running plugin backend processes. Called on app shutdown."""
    with _processes_lock:
        ids = list(_processes.keys())
    for pid in ids:
        stop_plugin_backend(pid)


# 进程退出时兜底清理全部插件后端子进程，避免残留后台轮询 - By AICode
atexit.register(stop_all)


# ----------------------- API Endpoints -----------------------


class InvokeInput(BaseModel):
    pluginId: str
    handler: str
    params: Optional[Dict[str, Any]] = None
    timeout: Optional[float] = 30.0


class StartStopInput(BaseModel):
    pluginId: str


class HostCallInput(BaseModel):
    pluginId: str
    method: str
    params: Optional[Dict[str, Any]] = None


@pluginBackendApp.post("/start")
def api_start(input: StartStopInput):
    """Start a plugin backend process."""
    plugin_id = input.pluginId.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))

    success = start_plugin_backend(plugin_id)
    if not success:
        raise HTTPException(
            status_code=500,
            detail=i18n_t("errors.failed_to_start_backend_for_plugin_check_that_ba", detail=plugin_id),
        )
    return Resp.ok({"running": True, "pluginId": plugin_id})


@pluginBackendApp.post("/stop")
def api_stop(input: StartStopInput):
    """Stop a plugin backend process."""
    plugin_id = input.pluginId.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))

    stop_plugin_backend(plugin_id)
    return Resp.ok({"running": False, "pluginId": plugin_id})


@pluginBackendApp.post("/invoke")
def api_invoke(input: InvokeInput):
    """Invoke a handler on a plugin's backend process."""
    plugin_id = input.pluginId.strip()
    handler_name = input.handler.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    if not handler_name:
        raise HTTPException(status_code=400, detail=i18n_t("errors.handler_is_required"))

    try:
        result = invoke_plugin_handler(
            plugin_id, handler_name, input.params or {}, input.timeout or 30.0
        )
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))

    if result.get("status") == "error":
        return Resp.fail(result.get("error", "Unknown error"))

    return Resp.ok(result.get("result"))


@pluginBackendApp.get("/status/{plugin_id}")
async def api_status(plugin_id: str):
    """Check if a plugin backend process is running."""
    plugin_id = plugin_id.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))

    with _processes_lock:
        proc = _processes.get(plugin_id)

    running = proc is not None and proc.is_running()
    handlers = proc._handlers if proc and running else []

    return Resp.ok({
        "running": running,
        "pluginId": plugin_id,
        "handlers": handlers,
    })


@pluginBackendApp.get("/depsStatus/{plugin_id}")
async def api_deps_status(plugin_id: str):
    """Return pip deps install status for depsStrategy=install plugins."""
    plugin_id = plugin_id.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    return Resp.ok(get_plugin_deps_status(plugin_id))


@pluginBackendApp.post("/retryDeps")
def api_retry_deps(input: StartStopInput):
    """Retry pip deps install in the background (depsStrategy=install)."""
    plugin_id = input.pluginId.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    try:
        return Resp.ok(retry_plugin_deps_install(plugin_id))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@pluginBackendApp.post("/restart")
def api_restart(input: StartStopInput):
    """Restart a plugin backend process."""
    plugin_id = input.pluginId.strip()
    if not plugin_id:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))

    stop_plugin_backend(plugin_id)
    success = start_plugin_backend(plugin_id)
    if not success:
        raise HTTPException(status_code=500, detail=i18n_t("errors.failed_to_restart_backend"))

    return Resp.ok({"running": True, "pluginId": plugin_id})


@pluginBackendApp.get("/logs/{plugin_id}")
async def api_get_logs(plugin_id: str):
    """Return the buffered log entries for a plugin backend."""
    pid = (plugin_id or "").strip()
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    return Resp.ok({"entries": get_plugin_logs(pid)})


@pluginBackendApp.post("/logs/clear")
async def api_clear_logs(input: StartStopInput):
    """Clear the buffered log entries for a plugin backend."""
    pid = input.pluginId.strip()
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    clear_plugin_logs(pid)
    return Resp.ok({"cleared": True, "pluginId": pid})


@pluginBackendApp.post("/hostCall")
async def api_host_call(input: HostCallInput):
    """Host-side common API for plugin backends (config/auth, etc.)."""
    pid = input.pluginId.strip()
    method = input.method.strip()
    if not pid:
        raise HTTPException(status_code=400, detail=i18n_t("errors.pluginid_is_required"))
    if not method:
        raise HTTPException(status_code=400, detail=i18n_t("errors.method_is_required"))
    try:
        result = await _invoke_host_api(pid, method, input.params or {})
        return Resp.ok(result)
    except Exception as e:
        # 捕获所有异常（不只是 RuntimeError），避免未捕获异常导致
        # FastAPI worker 异常退出、连接被关闭（子插件侧表现为
        # "Remote end closed connection without response"）。
        # 把异常信息通过 400 返回，便于子插件诊断。
        import logging as _logging
        _logging.getLogger("fat-notes.pluginBackend").warning(
            "hostCall 方法 %s 执行失败: %s: %s",
            method, type(e).__name__, e,
        )
        raise HTTPException(status_code=400, detail=f"{type(e).__name__}: {e}")

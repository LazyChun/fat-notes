# 终端Service
# Lightweight terminal command execution endpoint that powers the in-app
# Terminal panel (VSCode-like). It accepts a single command string with an
# optional working directory and runs it in a one-off subprocess. Built-in
# `cd` / `chdir` / `pwd` commands are handled directly so that the caller can
# keep track of the working directory across calls without spawning a
# persistent shell.

import base64
import os
import re
import shlex
import sys
import locale
import subprocess
import tempfile
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from d_types import Resp

terminalApp = APIRouter()


class ExecCmdInput(BaseModel):
    command: str
    cwd: Optional[str] = None
    timeout: Optional[float] = 60.0
    # 终端卡片指定 powershell / cmd / bash。面板终端不传，仍走一次性 shell。
    shell: Optional[str] = None


def _default_cwd() -> str:
    try:
        return os.getcwd()
    except Exception:
        return ""


def _parse_cd_target(cmd: str) -> Optional[str]:
    """Try to parse the target directory of a `cd <path>` command.

    Supports common forms used in PowerShell / cmd / bash:
      - cd <path>
      - chdir <path>
      - cd "<path with spaces>"
      - cd '<path>'
    Returns None when the command is not a pure directory change.
    """
    if not cmd:
        return None
    text = cmd.strip()
    if not text:
        return None
    lower = text.lower()
    head = ""
    rest = ""
    for prefix in ("cd ", "chdir "):
        if lower.startswith(prefix):
            head = prefix
            rest = text[len(prefix):]
            break
    if not head:
        # bare `cd` -> go to home directory
        if lower in ("cd", "chdir"):
            return os.path.expanduser("~")
        return None
    rest = rest.strip()
    if not rest:
        return os.path.expanduser("~")
    # Strip surrounding quotes if any
    if (rest.startswith('"') and rest.endswith('"')) or (
        rest.startswith("'") and rest.endswith("'")
    ):
        return rest[1:-1]
    try:
        # On Windows shlex with posix=False keeps backslashes intact
        parts = shlex.split(rest, posix=(os.name != "nt"))
    except Exception:
        parts = [rest]
    if not parts:
        return rest
    # only treat as pure cd when there's a single argument (no chained ops)
    if len(parts) > 1:
        return None
    return parts[0]


def _resolve_cwd(base_cwd: str, target: str) -> str:
    """Resolve the new working directory based on user input."""
    if not target:
        return base_cwd
    expanded = os.path.expanduser(os.path.expandvars(target))
    if not os.path.isabs(expanded):
        expanded = os.path.normpath(os.path.join(base_cwd or _default_cwd(), expanded))
    else:
        expanded = os.path.normpath(expanded)
    return expanded


def _decode_console_bytes(data: bytes, prefer_utf8: bool = False) -> str:
    """Decode subprocess byte output using the platform console encoding.

    On Chinese Windows the console is typically CP936 (GBK), while user
    commands may also produce UTF-8. We try a list of candidates and fall
    back to a lossy decode so the terminal never crashes on weird bytes.
    """
    if not data:
        return ""
    if prefer_utf8:
        try:
            return data.decode("utf-8")
        except Exception:
            pass
    candidates = []
    if sys.platform == "win32":
        # On Windows, prefer the active OEM console code page.
        try:
            import ctypes  # local import to avoid cost on non-Windows
            cp = ctypes.windll.kernel32.GetConsoleOutputCP()
            if cp:
                candidates.append(f"cp{int(cp)}")
        except Exception:
            pass
    # Locale-preferred encoding (e.g. cp936 / utf-8)
    try:
        pref = locale.getpreferredencoding(False)
        if pref:
            candidates.append(pref)
    except Exception:
        pass
    # Common fallbacks
    for enc in ("utf-8", "gbk", "cp936", "latin-1"):
        if enc not in candidates:
            candidates.append(enc)
    seen = set()
    for enc in candidates:
        key = enc.lower()
        if key in seen:
            continue
        seen.add(key)
        try:
            return data.decode(enc)
        except Exception:
            continue
    return data.decode("utf-8", errors="replace")


def _run_subprocess(cmd: str, cwd: str, timeout_s: float) -> dict:
    creation_flags = 0
    if sys.platform == "win32":
        # CREATE_NO_WINDOW prevents flashing a black console on Windows
        creation_flags = 0x08000000
    try:
        proc = subprocess.run(
            cmd,
            shell=True,
            capture_output=True,
            cwd=cwd or None,
            timeout=timeout_s,
            creationflags=creation_flags,
        )
        return {
            "stdout": _decode_console_bytes(proc.stdout or b""),
            "stderr": _decode_console_bytes(proc.stderr or b""),
            "exitCode": int(proc.returncode),
            "error": "",
        }
    except subprocess.TimeoutExpired as e:
        out = getattr(e, "stdout", None) or b""
        err = getattr(e, "stderr", None) or b""
        return {
            "stdout": _decode_console_bytes(out if isinstance(out, (bytes, bytearray)) else str(out).encode("utf-8", "replace")),
            "stderr": _decode_console_bytes(err if isinstance(err, (bytes, bytearray)) else str(err).encode("utf-8", "replace")),
            "exitCode": -1,
            "error": f"timeout after {timeout_s}s",
        }
    except Exception as e:
        return {
            "stdout": "",
            "stderr": "",
            "exitCode": -1,
            "error": str(e),
        }


def _as_bytes(value) -> bytes:
    if isinstance(value, (bytes, bytearray)):
        return bytes(value)
    if value is None:
        return b""
    return str(value).encode("utf-8", "replace")


def _prepare_shell_cwd(cwd: Optional[str]) -> str:
    base = cwd or _default_cwd()
    expanded = os.path.expanduser(os.path.expandvars(base))
    if not os.path.isabs(expanded):
        expanded = os.path.normpath(os.path.join(_default_cwd(), expanded))
    else:
        expanded = os.path.normpath(expanded)
    return expanded


def _run_argv(argv, cwd: str, timeout_s: float, prefer_utf8: bool = False, stdin_text: Optional[str] = None) -> dict:
    kwargs = {
        "capture_output": True,
        "cwd": cwd or None,
        "timeout": timeout_s,
    }
    if stdin_text is not None:
        kwargs["input"] = stdin_text.encode("utf-8")
    if sys.platform == "win32":
        kwargs["creationflags"] = 0x08000000
    try:
        proc = subprocess.run(argv, **kwargs)
        return {
            "stdout": _decode_console_bytes(proc.stdout or b"", prefer_utf8),
            "stderr": _decode_console_bytes(proc.stderr or b"", prefer_utf8),
            "exitCode": int(proc.returncode),
            "error": "",
        }
    except subprocess.TimeoutExpired as e:
        return {
            "stdout": _decode_console_bytes(_as_bytes(getattr(e, "stdout", None)), prefer_utf8),
            "stderr": _decode_console_bytes(_as_bytes(getattr(e, "stderr", None)), prefer_utf8),
            "exitCode": -1,
            "error": f"timeout after {timeout_s}s",
        }
    except FileNotFoundError:
        name = argv[0] if argv else ""
        return {
            "stdout": "",
            "stderr": "",
            "exitCode": -1,
            "error": f"shell not found: {name}",
        }
    except Exception as e:
        return {
            "stdout": "",
            "stderr": "",
            "exitCode": -1,
            "error": str(e),
        }


_PS_PRELUDE = (
    "$ProgressPreference = 'SilentlyContinue'\n"
    "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false\n"
    "$OutputEncoding = [Console]::OutputEncoding\n"
)


def _strip_ps_clixml(text: str) -> str:
    """Drop a CLIXML blob PowerShell writes when stderr is a pipe."""
    if not text or "#< CLIXML" not in text:
        return text
    kept = []
    skipping = False
    for line in text.splitlines(keepends=True):
        if not skipping and "#< CLIXML" in line:
            skipping = True
            if "</Objs>" in line:
                skipping = False
            continue
        if skipping:
            if "</Objs>" in line:
                skipping = False
            continue
        kept.append(line)
    return "".join(kept)


def _decode_ps_clixml(text: str) -> str:
    """Turn PowerShell's redirected stderr into readable error text."""
    if not text or "#< CLIXML" not in text:
        return text
    errors = re.findall(r'<S S="Error">(.*?)</S>', text)
    cleaned = _strip_ps_clixml(text).strip()
    if not errors:
        return cleaned
    prelude = {
        "$ProgressPreference = 'SilentlyContinue'",
        "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false",
        "$OutputEncoding = [Console]::OutputEncoding",
    }
    lines = []
    for item in errors:
        decoded = (
            item.replace("_x000D__x000A_", "\n")
            .replace("_x000D_", "\r")
            .replace("_x000A_", "\n")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", '"')
            .replace("&amp;", "&")
        )
        for line in decoded.splitlines():
            if line.strip() in prelude:
                continue
            lines.append(line)
    message = "\n".join(lines).strip()
    if cleaned and message:
        return cleaned + "\n" + message
    return message or cleaned


def _powershell_exe() -> str:
    if sys.platform == "win32":
        windir = os.environ.get("SystemRoot") or r"C:\Windows"
        system_ps = os.path.join(
            windir, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"
        )
        if os.path.isfile(system_ps):
            return system_ps
        return "powershell.exe"
    return "pwsh"


def _run_powershell(script: str, cwd: str, timeout_s: float) -> dict:
    full = _PS_PRELUDE + (script or "")
    exe = _powershell_exe()
    encoded = base64.b64encode(full.encode("utf-16le")).decode("ascii")
    if len(encoded) <= 24000:
        return _run_argv(
            [
                exe,
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-EncodedCommand",
                encoded,
            ],
            cwd,
            timeout_s,
            True,
        )
    fd, path = tempfile.mkstemp(suffix=".ps1", prefix="fat-term-")
    os.close(fd)
    try:
        with open(path, "w", encoding="utf-8-sig", newline="\n") as handle:
            handle.write(full)
        return _run_argv(
            [
                exe,
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                path,
            ],
            cwd,
            timeout_s,
            True,
        )
    finally:
        try:
            os.remove(path)
        except Exception:
            pass


def _run_cmd_script(script: str, cwd: str, timeout_s: float) -> dict:
    encoding = "gbk" if sys.platform == "win32" else "utf-8"
    body = "@echo off\r\n" + (script or "").replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\r\n")
    fd, path = tempfile.mkstemp(suffix=".bat", prefix="fat-term-")
    os.close(fd)
    try:
        with open(path, "w", encoding=encoding, errors="replace", newline="") as handle:
            handle.write(body)
        return _run_argv(["cmd.exe", "/d", "/c", path], cwd, timeout_s, False)
    finally:
        try:
            os.remove(path)
        except Exception:
            pass


def _run_bash(script: str, cwd: str, timeout_s: float) -> dict:
    return _run_argv(["bash", "-s"], cwd, timeout_s, True, script)


def _run_selected_shell(script: str, shell: str, cwd: str, timeout_s: float) -> dict:
    if shell == "powershell":
        result = _run_powershell(script, cwd, timeout_s)
        result["stderr"] = _decode_ps_clixml(result.get("stderr") or "")
        return result
    if shell == "cmd":
        return _run_cmd_script(script, cwd, timeout_s)
    if shell == "bash":
        return _run_bash(script, cwd, timeout_s)
    return _run_subprocess(script, cwd, timeout_s)


@terminalApp.get("/getDefaultCwd")
def get_default_cwd():
    return Resp.ok({"cwd": _default_cwd()})


@terminalApp.post("/exec")
def exec_command(body: ExecCmdInput):
    raw_cmd = (body.command or "").strip()
    shell = (body.shell or "").strip().lower()
    if shell == "pwsh":
        shell = "powershell"
    if shell not in ("powershell", "cmd", "bash"):
        shell = ""
    base_cwd = body.cwd or _default_cwd()
    if shell:
        base_cwd = _prepare_shell_cwd(base_cwd)
    if not raw_cmd:
        return Resp.ok(
            {
                "command": "",
                "cwd": base_cwd,
                "stdout": "",
                "stderr": "",
                "exitCode": 0,
                "error": "",
            }
        )

    try:
        timeout_s = float(body.timeout or 60)
    except Exception:
        timeout_s = 60.0
    if shell:
        timeout_s = min(600.0, max(1.0, timeout_s))
        if body.cwd and not os.path.isdir(base_cwd) and _parse_cd_target(raw_cmd) is None:
            return Resp.ok(
                {
                    "command": raw_cmd,
                    "cwd": body.cwd or "",
                    "stdout": "",
                    "stderr": f"cwd not found: {base_cwd}\n",
                    "exitCode": 1,
                    "error": "",
                }
            )

    # Built-in: cd / chdir
    cd_target = _parse_cd_target(raw_cmd)
    if cd_target is not None:
        new_cwd = _resolve_cwd(base_cwd, cd_target)
        if not os.path.isdir(new_cwd):
            return Resp.ok(
                {
                    "command": raw_cmd,
                    "cwd": base_cwd,
                    "stdout": "",
                    "stderr": f"cd: no such directory: {new_cwd}\n",
                    "exitCode": 1,
                    "error": "",
                }
            )
        return Resp.ok(
            {
                "command": raw_cmd,
                "cwd": new_cwd,
                "stdout": "",
                "stderr": "",
                "exitCode": 0,
                "error": "",
            }
        )

    # Built-in: pwd
    if raw_cmd.lower() in ("pwd", "cwd"):
        return Resp.ok(
            {
                "command": raw_cmd,
                "cwd": base_cwd,
                "stdout": (base_cwd or "") + "\n",
                "stderr": "",
                "exitCode": 0,
                "error": "",
            }
        )

    # Built-in: clear / cls (no-op on the server, the client clears xterm)
    if raw_cmd.lower() in ("clear", "cls"):
        return Resp.ok(
            {
                "command": raw_cmd,
                "cwd": base_cwd,
                "stdout": "",
                "stderr": "",
                "exitCode": 0,
                "error": "",
                "clear": True,
            }
        )

    if shell:
        result = _run_selected_shell(raw_cmd, shell, base_cwd, timeout_s)
    else:
        result = _run_subprocess(raw_cmd, base_cwd, timeout_s)
    return Resp.ok(
        {
            "command": raw_cmd,
            "cwd": base_cwd,
            **result,
        }
    )

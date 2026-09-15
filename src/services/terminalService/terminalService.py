# 终端Service
# Lightweight terminal command execution endpoint that powers the in-app
# Terminal panel (VSCode-like). It accepts a single command string with an
# optional working directory and runs it in a one-off subprocess. Built-in
# `cd` / `chdir` / `pwd` commands are handled directly so that the caller can
# keep track of the working directory across calls without spawning a
# persistent shell.

import os
import shlex
import sys
import locale
import subprocess
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from d_types import Resp

terminalApp = APIRouter()


class ExecCmdInput(BaseModel):
    command: str
    cwd: Optional[str] = None
    timeout: Optional[float] = 60.0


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


def _decode_console_bytes(data: bytes) -> str:
    """Decode subprocess byte output using the platform console encoding.

    On Chinese Windows the console is typically CP936 (GBK), while user
    commands may also produce UTF-8. We try a list of candidates and fall
    back to a lossy decode so the terminal never crashes on weird bytes.
    """
    if not data:
        return ""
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


@terminalApp.get("/getDefaultCwd")
def get_default_cwd():
    return Resp.ok({"cwd": _default_cwd()})


@terminalApp.post("/exec")
def exec_command(body: ExecCmdInput):
    raw_cmd = (body.command or "").strip()
    base_cwd = body.cwd or _default_cwd()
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

    result = _run_subprocess(raw_cmd, base_cwd, timeout_s)
    return Resp.ok(
        {
            "command": raw_cmd,
            "cwd": base_cwd,
            **result,
        }
    )

# 命令行工具
# Terminal / console command execution utility.
#
# Provides a single function ``execTerminalCmd`` that runs a shell command in a
# subprocess and returns a structured result ``{stdout, stderr, exitCode, ...}``.
#
# The function is also exposed as a source-code string (``TERMINAL_EXEC_CODE``)
# so that it can be embedded into built-in MCP tools of ``pyFunc`` type, which
# execute the code via ``exec()`` in an isolated namespace.
#
# The source string is the definition itself. Do not switch this back to
# ``inspect.getsource``: a PyInstaller build has no .py on disk, so that call
# raises ``OSError: could not get source code`` while importing and the exe exits.

# Annotations are intentionally omitted so this source can be executed via
# ``exec()`` inside an isolated namespace without ``Any`` / ``Dict`` predefined.
TERMINAL_EXEC_CODE = """\
def execTerminalCmd(params):
    \"\"\"Execute a shell command in the local console.

    Parameters (dict):
        command: str   the shell command to run (required)
        cwd:     str   working directory (optional)
        timeout: float timeout in seconds (default 60)

    Returns a dict with: success, command, cwd, stdout, stderr, exitCode, error?
    \"\"\"
    import subprocess
    p = params if isinstance(params, dict) else {}
    cmd = p.get("command")
    if not cmd or not str(cmd).strip():
        return {
            "success": False,
            "command": "",
            "cwd": "",
            "stdout": "",
            "stderr": "",
            "exitCode": -1,
            "error": "command is required",
        }
    cwd = p.get("cwd") or None
    try:
        timeout_s = float(p.get("timeout") or 60)
    except Exception:
        timeout_s = 60.0
    try:
        proc = subprocess.run(
            str(cmd),
            shell=True,
            capture_output=True,
            cwd=cwd,
            timeout=timeout_s,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        return {
            "success": proc.returncode == 0,
            "command": str(cmd),
            "cwd": cwd or "",
            "stdout": proc.stdout or "",
            "stderr": proc.stderr or "",
            "exitCode": int(proc.returncode),
        }
    except subprocess.TimeoutExpired as e:
        return {
            "success": False,
            "command": str(cmd),
            "cwd": cwd or "",
            "stdout": (getattr(e, "stdout", "") or ""),
            "stderr": (getattr(e, "stderr", "") or ""),
            "exitCode": -1,
            "error": f"timeout after {timeout_s}s",
        }
    except Exception as e:
        return {
            "success": False,
            "command": str(cmd),
            "cwd": cwd or "",
            "stdout": "",
            "stderr": "",
            "exitCode": -1,
            "error": str(e),
        }
"""

exec(TERMINAL_EXEC_CODE)

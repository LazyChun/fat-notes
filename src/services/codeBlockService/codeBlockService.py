# Code 卡片运行。
# JavaScript 在浏览器沙箱里执行；Python 在这里执行。
# 只开放计算用的内置函数和少量标准库，不提供文件、进程和网络。

import asyncio
import json
import keyword
import traceback
from typing import Any, Dict, List, Tuple

from fastapi import APIRouter
from pydantic import BaseModel

from d_types import Resp

codeBlockApp = APIRouter()

SAFE_BUILTINS = {
    "abs": abs,
    "all": all,
    "any": any,
    "bool": bool,
    "dict": dict,
    "enumerate": enumerate,
    "filter": filter,
    "float": float,
    "format": format,
    "frozenset": frozenset,
    "hasattr": hasattr,
    "hash": hash,
    "int": int,
    "isinstance": isinstance,
    "issubclass": issubclass,
    "iter": iter,
    "len": len,
    "list": list,
    "map": map,
    "max": max,
    "min": min,
    "next": next,
    "object": object,
    "pow": pow,
    "range": range,
    "repr": repr,
    "reversed": reversed,
    "round": round,
    "set": set,
    "slice": slice,
    "sorted": sorted,
    "str": str,
    "sum": sum,
    "tuple": tuple,
    "type": type,
    "zip": zip,
    "True": True,
    "False": False,
    "None": None,
    "BaseException": BaseException,
    "Exception": Exception,
    "__build_class__": __build_class__,
}

ALLOWED_IMPORT_ROOTS = {
    "__future__",
    "typing",
    "json",
    "math",
    "re",
    "datetime",
    "time",
    "collections",
    "itertools",
    "functools",
}

RUN_TIMEOUT_SECONDS = 15


class RunCodeInput(BaseModel):
    language: str = "python"
    code: str = ""
    params: Dict[str, Any] = {}


def _limited_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = (name or "").split(".", 1)[0]
    if root not in ALLOWED_IMPORT_ROOTS:
        raise ImportError(f"Import of '{root}' is not allowed")
    return __import__(name, globals, locals, fromlist, level)


def _jsonable(value: Any) -> Any:
    try:
        json.dumps(value)
        return value
    except TypeError:
        pass
    if isinstance(value, dict):
        return {str(key): _jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_jsonable(item) for item in value]
    return str(value)


def _normalize_result(value: Any) -> Any:
    if value is None:
        return {}
    if isinstance(value, dict):
        return _jsonable(value)
    return {"result": _jsonable(value)}


def _can_inject(name: str) -> bool:
    if not isinstance(name, str) or not name.isidentifier():
        return False
    if keyword.iskeyword(name):
        return False
    if name.startswith("_"):
        return False
    return name not in {"params", "print", "ret"}


class _TripleState:
    def __init__(self):
        self.quote = None

    def feed(self, line: str):
        i = 0
        in_single = False
        in_double = False
        while i < len(line):
            if self.quote:
                if line.startswith(self.quote, i):
                    self.quote = None
                    i += 3
                    continue
                i += 1
                continue
            if in_single or in_double:
                if line[i] == "\\":
                    i += 2
                    continue
                if in_single and line[i] == "'":
                    in_single = False
                elif in_double and line[i] == '"':
                    in_double = False
                i += 1
                continue
            if line.startswith('"""', i) or line.startswith("'''", i):
                self.quote = line[i : i + 3]
                i += 3
                continue
            if line[i] == "#":
                break
            if line[i] == "'":
                in_single = True
            elif line[i] == '"':
                in_double = True
            i += 1


def _wrap_python(code: str, names: List[str]) -> Tuple[str, int]:
    lines = []
    state = _TripleState()
    for raw in (code or "").split("\n"):
        stripped = raw.strip()
        if stripped.startswith("from __future__ import"):
            continue
        if state.quote:
            lines.append(raw)
        else:
            lines.append(("    " + raw) if raw.strip() else raw)
        state.feed(raw)
    body = "\n".join(lines)
    if not body.strip():
        body = "    pass"
    prelude = ["    params = __fat_inputs"]
    prelude.extend(
        f"    {name} = __fat_inputs[{name!r}]" for name in names
    )
    shift = 1 + len(prelude)
    source = (
        "def __fat_user_code__(__fat_inputs):\n"
        + "\n".join(prelude)
        + "\n"
        + body
        + "\n"
    )
    return source, shift


def _run_python_task(code: str, params: Dict[str, Any]) -> Tuple[Any, List[Dict[str, str]]]:
    logs: List[Dict[str, str]] = []

    def user_print(*args, sep=" ", end="\n", file=None, flush=False):
        text = sep.join(str(item) for item in args)
        if end and end != "\n":
            text = text + end.rstrip("\n")
        logs.append({"level": "log", "text": text})

    builtins = dict(SAFE_BUILTINS)
    builtins["print"] = user_print
    builtins["__import__"] = _limited_import
    env: Dict[str, Any] = {
        "__builtins__": builtins,
        "__name__": "__main__",
        "json": json,
        "params": params or {},
    }
    names = [key for key in (params or {}) if _can_inject(key)]
    wrapped, _shift = _wrap_python(code, names)
    compiled = compile(wrapped, "<code>", "exec")
    exec(compiled, env, env)
    result = env["__fat_user_code__"](params or {})
    return result, logs


async def run_python(code: str, params: Dict[str, Any]) -> Dict[str, Any]:
    if not str(code or "").strip():
        return {"ok": False, "result": {}, "logs": [], "error": "empty"}
    names = [key for key in (params or {}) if _can_inject(str(key))]
    _wrapped, shift = _wrap_python(code, names)
    loop = asyncio.get_running_loop()
    try:
        result, logs = await asyncio.wait_for(
            loop.run_in_executor(None, _run_python_task, code, params or {}),
            timeout=RUN_TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        return {"ok": False, "result": {}, "logs": [], "error": "timeout"}
    except SyntaxError as exc:
        line_no = max((exc.lineno or 1) - shift, 1)
        return {
            "ok": False,
            "result": {},
            "logs": [],
            "error": f"SyntaxError: {exc.msg} (line {line_no})",
        }
    except Exception as exc:
        frames = traceback.extract_tb(exc.__traceback__)
        code_frames = [frame for frame in frames if frame.filename == "<code>"]
        if code_frames:
            line_no = max((code_frames[-1].lineno or 1) - shift, 1)
            detail = f"{exc.__class__.__name__}: {exc} (line {line_no})"
        else:
            detail = f"{exc.__class__.__name__}: {exc}"
        return {
            "ok": False,
            "result": {},
            "logs": [],
            "error": detail,
        }
    return {
        "ok": True,
        "result": _normalize_result(result),
        "logs": logs,
        "error": "",
    }


@codeBlockApp.post("/run", response_model=Resp)
async def run_code(body: RunCodeInput):
    language = (body.language or "").strip().lower()
    if language != "python":
        return Resp.fail("errors.unknown")
    if not str(body.code or "").strip():
        return Resp.ok({"ok": False, "result": {}, "logs": [], "error": "empty"})
    try:
        data = await run_python(body.code, body.params or {})
    except Exception as exc:
        return Resp.fail(str(exc))
    return Resp.ok(data)

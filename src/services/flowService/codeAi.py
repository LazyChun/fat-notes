"""用自然语言生成或修改代码。

scene 区分三种编辑器：
- flow：工作流代码节点，必须有 main，并用 ret 对象字面量声明输出
- block：代码卡片，脚本直接 return，打印进终端
- terminal：终端卡片，按当前 shell 写命令，联动变量用 $名称
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from d_types import Resp
from locales import t as i18n_t

_ALLOWED_PY_ROOTS = {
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

_CODE_FENCE_RE = re.compile(
    r"```(?:javascript|js|python|py|typescript|ts|powershell|ps1|cmd|bat|batch|bash|sh|shell)?[ \t]*\n([\s\S]*?)```",
    re.IGNORECASE,
)
_JSON_FENCE_RE = re.compile(r"```json[ \t]*\n([\s\S]*?)```", re.IGNORECASE)
_PY_FROM_RE = re.compile(r"^from\s+([A-Za-z_][\w.]*)\s+import\b")
_PY_IMPORT_RE = re.compile(r"^import\s+(.+)$")


class CodeParamHint(BaseModel):
    name: str = ""
    dataType: str = ""
    description: str = ""


class GenerateCodeInput(BaseModel):
    prompt: str
    modelId: Optional[str] = None
    # flow | block | terminal
    scene: str = "flow"
    # javascript | python | powershell | cmd | bash
    codeType: str = "javascript"
    code: str = ""
    inParams: List[CodeParamHint] = Field(default_factory=list)
    outParams: List[CodeParamHint] = Field(default_factory=list)
    # 终端卡片的工作目录等补充说明
    extra: str = ""


def _loads_object(text: str) -> Optional[Dict[str, Any]]:
    try:
        data = json.loads(text)
    except Exception:
        return None
    return data if isinstance(data, dict) else None


def _unwrap_code(text: str) -> str:
    raw = (text or "").replace("\ufeff", "").replace("\r\n", "\n").replace("\r", "\n").strip()
    fenced = _CODE_FENCE_RE.search(raw)
    if fenced:
        raw = fenced.group(1).strip()
    return raw.strip()


def _parse_json_envelope(raw: str) -> Optional[Dict[str, Any]]:
    data = _loads_object(raw)
    if data and isinstance(data.get("code"), str):
        return data
    fenced = _JSON_FENCE_RE.search(raw)
    if fenced:
        data = _loads_object(fenced.group(1).strip())
        if data and isinstance(data.get("code"), str):
            return data
    start = raw.find("{")
    end = raw.rfind("}")
    if start < 0 or end <= start:
        return None
    data = _loads_object(raw[start : end + 1])
    if data and isinstance(data.get("code"), str):
        return data
    return None


def extract_generated_code(text: str) -> Optional[Dict[str, str]]:
    """从模型回复里取出 summary 和完整源码。"""
    raw = (text or "").strip()
    if not raw:
        return None
    parsed = _parse_json_envelope(raw)
    if parsed:
        code = _unwrap_code(str(parsed.get("code") or ""))
        if code:
            summary = str(parsed.get("summary") or "").strip()
            return {"summary": summary[:500], "code": code}
    fenced = _CODE_FENCE_RE.search(raw)
    if not fenced:
        return None
    code = fenced.group(1).strip()
    if not code:
        return None
    return {"summary": "", "code": code}


def _normalize_scene(scene: str) -> str:
    text = (scene or "flow").strip().lower()
    if text in {"flow", "block", "terminal"}:
        return text
    return ""


def _normalize_code_type(code_type: str, scene: str) -> str:
    text = (code_type or "").strip().lower()
    if scene == "terminal":
        if text in {"powershell", "ps", "ps1"}:
            return "powershell"
        if text in {"cmd", "bat", "batch"}:
            return "cmd"
        if text in {"bash", "sh", "shell"}:
            return "bash"
        return ""
    if text in {"js", "javascript", "typescript", "ts"}:
        return "javascript"
    if text in {"py", "python"}:
        return "python"
    return ""


def _has_entry(code: str, code_type: str) -> bool:
    if code_type == "python":
        return re.search(r"(?m)^\s*(?:async\s+)?def\s+main\s*\(", code) is not None
    return re.search(r"(?m)^\s*(?:async\s+)?function\s+main\s*\(", code) is not None


def _has_return(code: str) -> bool:
    return re.search(r"(?m)^\s*return\b", code) is not None


def _has_ret_literal(code: str, code_type: str) -> bool:
    if code_type == "python":
        return re.search(r"(?m)^\s*ret(?:\s*:\s*[\w\[\], ]+)?\s*=\s*\{", code) is not None
    return re.search(r"(?m)^\s*(?:const|let|var)\s+ret\s*=\s*\{", code) is not None


def _disallowed_py_imports(code: str) -> List[str]:
    found: List[str] = []
    for line in code.splitlines():
        stripped = line.split("#", 1)[0].strip()
        if not stripped:
            continue
        roots: List[str] = []
        from_match = _PY_FROM_RE.match(stripped)
        if from_match:
            roots.append(from_match.group(1).split(".", 1)[0])
        else:
            import_match = _PY_IMPORT_RE.match(stripped)
            if import_match:
                for part in import_match.group(1).split(","):
                    name = part.strip().split(" as ")[0].strip()
                    if name:
                        roots.append(name.split(".", 1)[0])
        for root in roots:
            if root not in _ALLOWED_PY_ROOTS and root not in found:
                found.append(root)
    return found


def _param_lines(items: List[CodeParamHint]) -> str:
    rows = []
    for item in items:
        name = (item.name or "").strip()
        if not name:
            continue
        desc = (item.description or "").strip()
        rows.append(
            {
                "name": name,
                "dataType": (item.dataType or "").strip(),
                "description": desc,
            }
        )
    if not rows:
        return "[]"
    return json.dumps(rows, ensure_ascii=False)[:4000]


def _scene_rules(scene: str, code_type: str) -> str:
    if scene == "terminal":
        shell = {"powershell": "PowerShell", "cmd": "CMD", "bash": "Bash"}.get(
            code_type, code_type
        )
        return f"""
当前是终端卡片，shell 是 {shell}。命令会在用户本机、卡片配置的工作目录里执行。
- 只写 {shell} 语法。
- 联动变量一律写成 $变量名。三种 shell 都用这个写法，不要用 %变量名%、${{env:变量名}} 来读联动值。
- 运行前 $变量名 会被替换成已经加过引号的字面量，所以不要再给 $变量名 包一层引号。
- 只能使用给定的联动变量名，不要编造。$PWD 这类 shell 自己的变量可以保留。
- 输出固定是 stdout、stderr、exitCode、cwd，不要在脚本里构造 ret 或 return。
- 没有要求切换目录时，不要额外 cd。
"""
    if scene == "block" and code_type == "python":
        return """
当前是代码卡片里的 Python。源码会被缩进后放进一个函数执行。
- 直接写语句，不要包 def main，也不要写 async def。
- 联动变量在 params 里，合法的变量名也会成为同名局部变量。
- 用 return 返回一个字典，字段会成为联动出参。用户没要求改输出时，保留现有 return 字段。
- print 会显示在终端。
- 只允许 import：typing、json、math、re、datetime、time、collections、itertools、functools。
- 不要访问文件、网络或系统命令，不要使用 os、sys、subprocess、open、eval、exec。
"""
    if scene == "block":
        return """
当前是代码卡片里的 JavaScript。源码会放进异步函数执行，因此可以使用 await，也可以在顶层 return。
- 不要写 function main。直接写语句。
- 联动变量在 params 上，合法的变量名也会成为同名局部变量。
- 用 return 返回一个对象，字段会成为联动出参。用户没要求改输出时，保留现有 return 字段。
- console.log、console.info、console.warn、console.error 会显示在终端。
- 这是隔离的浏览器脚本，不要使用 import、require，也不要访问父页面 DOM、本地文件或 Node.js API。
"""
    if code_type == "python":
        return """
当前语言是 Python。
- 入口必须是 `async def main(args: Args) -> Output:`。
- 用 `params = args.params` 取出输入，再通过 `params['字段名']` 读取。
- 输出必须写成 `ret: Output = { ... }` 这种字典字面量，然后 `return ret`。键名就是节点输出字段。
- 只允许 import：typing、json、math、re、datetime、time、collections、itertools、functools。
- 不要访问文件、网络或系统命令，不要使用 os、sys、subprocess、open、eval、exec。
"""
    return """
当前语言是 JavaScript。
- 入口必须是 `async function main({ params }: Args): Promise<Output>`。
- 通过 `params.字段名` 读取输入。
- 输出必须写成 `const ret = { ... };` 这种对象字面量，然后 `return ret`。键名就是节点输出字段。
- 运行前会去掉类型标注，并且不能使用 await。不要使用 import、require、fetch、DOM、Node.js API、网络或文件。
- 只写同步的普通 JavaScript，可以使用对象、数组、字符串、数字、Math、JSON、Date 和正则。
"""


def _scene_intro(scene: str) -> str:
    if scene == "terminal":
        return "你是终端卡片的命令生成器。根据用户要求生成或修改当前编辑器里的命令。"
    if scene == "block":
        return "你是代码卡片的源码生成器。根据用户要求生成或修改当前编辑器里的代码。"
    return "你是工作流代码节点的源码生成器。根据用户要求生成或修改当前编辑器里的代码。"


def _build_messages(body: GenerateCodeInput, code_type: str, scene: str) -> tuple[str, str]:
    keep_args = ""
    if scene == "flow":
        keep_args = "如果当前代码已经有 Args 定义，保留它，并让字段与输入参数一致；如果没有，不要添加。\n"
    sys_prompt = f"""{_scene_intro(scene)}
只返回一个 JSON 对象，不要 Markdown，不要解释。
summary 使用与用户要求相同的语言，用一句话说明改了什么。
JSON 结构：
{{"summary":"一句话","code":"完整源码"}}
code 是用来替换编辑器的完整内容。
用户没要求改的逻辑、注释和字段名请保留。
{keep_args}输入字段名只能来自给定列表，不要编造。没有输入时，不要假设存在 input。
{_scene_rules(scene, code_type)}"""
    code = body.code or ""
    truncated = False
    if len(code) > 16000:
        code = code[:16000]
        truncated = True
    if scene == "terminal":
        current_label = "当前命令:"
        empty_text = "（空，请按当前 shell 新写）"
        input_label = "联动变量:"
        output_label = "固定输出:"
    elif scene == "block":
        current_label = "当前代码:"
        empty_text = "（空，请按该语言新写）"
        input_label = "联动变量:"
        output_label = "现有 return 字段:"
    else:
        current_label = "当前代码:"
        empty_text = "（空，请按该语言的入口模板新写）"
        input_label = "输入参数:"
        output_label = "现有输出字段:"
    user_parts = [
        f"语言: {code_type}",
        input_label,
        _param_lines(body.inParams),
        output_label,
        _param_lines(body.outParams),
    ]
    if scene == "terminal":
        cwd = (body.extra or "").strip()[:1000]
        user_parts.extend(["工作目录:", cwd or "未指定，使用应用当前目录"])
    user_parts.extend([current_label, code.strip() or empty_text])
    if truncated:
        user_parts.append("当前内容过长，上面只保留了前 16000 个字符。")
    user_parts.extend(["用户要求:", body.prompt.strip()])
    return sys_prompt, "\n".join(user_parts)


def _import_warnings(code: str) -> List[str]:
    denied = _disallowed_py_imports(code)
    if not denied:
        return []
    return [i18n_t("errors.code_ai_import_not_allowed", detail=", ".join(denied))]


def _accept(text: str, code_type: str, scene: str) -> Optional[Dict[str, Any]]:
    found = extract_generated_code(text)
    if not found or len(found["code"]) > 30000:
        return None
    warnings: List[str] = []
    if scene == "flow":
        if not _has_entry(found["code"], code_type):
            return None
        if not _has_ret_literal(found["code"], code_type):
            warnings.append(i18n_t("errors.code_ai_missing_ret"))
        if code_type == "python":
            warnings.extend(_import_warnings(found["code"]))
    elif scene == "block":
        if not found["code"].strip():
            return None
        if not _has_return(found["code"]):
            warnings.append(i18n_t("errors.code_ai_missing_return"))
        if code_type == "python":
            warnings.extend(_import_warnings(found["code"]))
    elif not found["code"].strip():
        return None
    return {
        "summary": found["summary"],
        "code": found["code"],
        "warnings": warnings,
    }


async def generate_code_by_ai(body: GenerateCodeInput):
    prompt = (body.prompt or "").strip()
    if not prompt:
        return Resp.fail("errors.code_ai_prompt_required")
    if len(prompt) > 4000:
        prompt = prompt[:4000]
        body = body.model_copy(update={"prompt": prompt})
    scene = _normalize_scene(body.scene)
    if not scene:
        return Resp.fail("errors.code_ai_unsupported_type")
    code_type = _normalize_code_type(body.codeType, scene)
    if not code_type:
        return Resp.fail("errors.code_ai_unsupported_type")

    from services.llmService.llmService import llm_provider

    sys_prompt, user_prompt = _build_messages(body, code_type, scene)
    payload: Dict[str, Any] = {
        "modelId": (body.modelId or "").strip(),
        "sysPrompt": sys_prompt,
        "userPrompt": user_prompt,
    }
    try:
        result = await llm_provider(payload)
    except Exception as exc:
        return Resp.fail(str(exc))

    content = str((result or {}).get("content") or "")
    accepted = _accept(content, code_type, scene)
    if accepted is None:
        retry_need = "包含 main 入口的完整源码" if scene == "flow" else "完整源码"
        retry_payload = {
            **payload,
            "userPrompt": user_prompt
            + f"\n\n你上一次的回复无法解析成{retry_need}。请只重新输出一个 JSON 对象，code 字段是完整内容。\n"
            + content[:2000],
        }
        try:
            result = await llm_provider(retry_payload)
        except Exception as exc:
            return Resp.fail(str(exc))
        content = str((result or {}).get("content") or "")
        accepted = _accept(content, code_type, scene)
    if accepted is None:
        return Resp.fail("errors.code_ai_invalid_result")
    return Resp.ok(accepted)

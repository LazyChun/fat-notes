"""用自然语言生成或修改代码节点里的源码。

模型只返回完整源码。这里负责把回复收成编辑器能直接替换的代码，
并标出运行环境放不下的 import、以及无法识别输出字段的写法。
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
    r"```(?:javascript|js|python|py|typescript|ts)?[ \t]*\n([\s\S]*?)```",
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
    # javascript | python
    codeType: str = "javascript"
    code: str = ""
    inParams: List[CodeParamHint] = Field(default_factory=list)
    outParams: List[CodeParamHint] = Field(default_factory=list)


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


def _normalize_code_type(code_type: str) -> str:
    text = (code_type or "").strip().lower()
    if text in {"js", "javascript", "typescript", "ts"}:
        return "javascript"
    if text in {"py", "python"}:
        return "python"
    return ""


def _has_entry(code: str, code_type: str) -> bool:
    if code_type == "python":
        return re.search(r"(?m)^\s*(?:async\s+)?def\s+main\s*\(", code) is not None
    return re.search(r"(?m)^\s*(?:async\s+)?function\s+main\s*\(", code) is not None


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


def _build_messages(body: GenerateCodeInput, code_type: str) -> tuple[str, str]:
    if code_type == "python":
        rules = """
当前语言是 Python。
- 入口必须是 `async def main(args: Args) -> Output:`。
- 用 `params = args.params` 取出输入，再通过 `params['字段名']` 读取。
- 输出必须写成 `ret: Output = { ... }` 这种字典字面量，然后 `return ret`。键名就是节点输出字段。
- 只允许 import：typing、json、math、re、datetime、time、collections、itertools、functools。
- 不要访问文件、网络或系统命令，不要使用 os、sys、subprocess、open、eval、exec。
"""
    else:
        rules = """
当前语言是 JavaScript。
- 入口必须是 `async function main({ params }: Args): Promise<Output>`。
- 通过 `params.字段名` 读取输入。
- 输出必须写成 `const ret = { ... };` 这种对象字面量，然后 `return ret`。键名就是节点输出字段。
- 运行前会去掉类型标注，并且不能使用 await。不要使用 import、require、fetch、DOM、Node.js API、网络或文件。
- 只写同步的普通 JavaScript，可以使用对象、数组、字符串、数字、Math、JSON、Date 和正则。
"""
    sys_prompt = f"""你是工作流代码节点的源码生成器。根据用户要求生成或修改当前编辑器里的代码。
只返回一个 JSON 对象，不要 Markdown，不要解释。
summary 使用与用户要求相同的语言，用一句话说明改了什么。
JSON 结构：
{{"summary":"一句话","code":"完整源码"}}
code 是用来替换编辑器的完整源码。
用户没要求改的逻辑、注释和字段名请保留。
如果当前代码已经有 Args 定义，保留它，并让字段与输入参数一致；如果没有，不要添加。
输入字段名只能来自给定的输入参数，不要编造。没有输入参数时，不要假设存在 input。
用户没要求改输出时，保留现有输出字段名。
{rules}"""
    code = body.code or ""
    truncated = False
    if len(code) > 16000:
        code = code[:16000]
        truncated = True
    user_parts = [
        f"语言: {code_type}",
        "输入参数:",
        _param_lines(body.inParams),
        "现有输出字段:",
        _param_lines(body.outParams),
        "当前代码:",
        code.strip() or "（空，请按该语言的入口模板新写）",
    ]
    if truncated:
        user_parts.append("当前代码过长，上面只保留了前 16000 个字符。")
    user_parts.extend(["用户要求:", body.prompt.strip()])
    return sys_prompt, "\n".join(user_parts)


def _accept(text: str, code_type: str) -> Optional[Dict[str, Any]]:
    found = extract_generated_code(text)
    if not found or not _has_entry(found["code"], code_type):
        return None
    if len(found["code"]) > 30000:
        return None
    warnings: List[str] = []
    if not _has_ret_literal(found["code"], code_type):
        warnings.append(i18n_t("errors.code_ai_missing_ret"))
    if code_type == "python":
        denied = _disallowed_py_imports(found["code"])
        if denied:
            warnings.append(
                i18n_t("errors.code_ai_import_not_allowed", detail=", ".join(denied))
            )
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
    code_type = _normalize_code_type(body.codeType)
    if not code_type:
        return Resp.fail("errors.code_ai_unsupported_type")

    from services.llmService.llmService import llm_provider

    sys_prompt, user_prompt = _build_messages(body, code_type)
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
    accepted = _accept(content, code_type)
    if accepted is None:
        retry_payload = {
            **payload,
            "userPrompt": user_prompt
            + "\n\n你上一次的回复无法解析成包含 main 入口的完整源码。请只重新输出一个 JSON 对象，code 字段是完整源码。\n"
            + content[:2000],
        }
        try:
            result = await llm_provider(retry_payload)
        except Exception as exc:
            return Resp.fail(str(exc))
        content = str((result or {}).get("content") or "")
        accepted = _accept(content, code_type)
    if accepted is None:
        return Resp.fail("errors.code_ai_invalid_result")
    return Resp.ok(accepted)

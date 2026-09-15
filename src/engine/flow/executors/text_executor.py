import json
import re
from typing import Any, Dict, List, Optional, Tuple, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult

if TYPE_CHECKING:
    from c_types.Flow import TextNode


_MUSTACHE_PATTERN = re.compile(r"\{\{\s*([^}]+?)\s*\}\}")
_DOLLAR_PATTERN = re.compile(
    r"\$(?!\{)([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\[\d+\])*)(?:&)?"
)


class TextExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "text"

    def validate(self, node: "TextNode") -> ValidationResult:
        errors = []
        arr_join = getattr(node, "arrJoin", None)
        if arr_join is None:
            errors.append("arrJoin is required")
        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "TextNode", context: ExecutionContext) -> NodeExecutionResult:
        log_inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            in_params = getattr(node, "inParams", None) or []
            params: Dict[str, Any] = {}
            for param in in_params:
                param_id = getattr(param, "id", None)
                param_name = getattr(param, "name", None) or getattr(param, "fieldKey", None) or param_id
                if not param_name:
                    continue
                if param_id is not None and param_id in inputs:
                    params[param_name] = inputs[param_id]
                    continue
                if param_name in inputs:
                    params[param_name] = inputs[param_name]

            log_inputs = dict(params)

            arr_join_raw = getattr(node, "arrJoin", ",") or ","
            arr_join = self._decode_escape(arr_join_raw)

            template = getattr(node, "text", None) or ""
            if template == "$[varRef]&":
                var_ref = getattr(node, "varRef", None)
                if var_ref is not None:
                    template_val = context.resolve_var_ref(var_ref)
                    template = self._stringify(template_val, arr_join)
            rendered = self._render_template(template, params, context, arr_join)

            result: Any = rendered

            text_split_raw = getattr(node, "textSplit", None)
            text_split = self._decode_escape(text_split_raw) if text_split_raw else ""
            if isinstance(result, str) and text_split:
                result = result.split(text_split)

            output_to_json = bool(getattr(node, "outputToJson", False))
            if output_to_json:
                result = json.dumps(result, ensure_ascii=False)

            outputs = self._build_text_outputs(node, result)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs)

    @staticmethod
    def _decode_escape(value: Any) -> str:
        if value is None:
            return ""
        if not isinstance(value, str):
            return str(value)
        mapping = {
            "\\n": "\n",
            "\\t": "\t",
            "\\r": "\r",
        }
        return mapping.get(value, value)

    def _render_template(
        self,
        template: str,
        params: Dict[str, Any],
        context: ExecutionContext,
        arr_join: str,
    ) -> str:
        resolved = context.resolve_value(template)
        resolved_text = resolved if isinstance(resolved, str) else self._stringify(resolved, arr_join)

        def replace_mustache(match: re.Match) -> str:
            expr = match.group(1).strip()
            val = self._resolve_expr(expr, params, context)
            return self._stringify(val, arr_join)

        after_mustache = _MUSTACHE_PATTERN.sub(replace_mustache, resolved_text)

        def replace_dollar(match: re.Match) -> str:
            expr = match.group(1).strip()
            val = self._resolve_expr(expr, params, context)
            return self._stringify(val, arr_join)

        return _DOLLAR_PATTERN.sub(replace_dollar, after_mustache)

    def _resolve_expr(
        self,
        expr: str,
        params: Dict[str, Any],
        context: ExecutionContext,
    ) -> Any:
        root, segments = self._parse_path(expr)
        if not root:
            return None

        current: Any = params.get(root)
        if current is None and root not in params:
            current = context.get_variable(root)

        for seg in segments:
            if current is None:
                return None
            if isinstance(seg, int):
                if isinstance(current, (list, tuple)) and 0 <= seg < len(current):
                    current = current[seg]
                else:
                    return None
            else:
                if isinstance(current, dict):
                    current = current.get(seg)
                elif hasattr(current, seg):
                    current = getattr(current, seg)
                else:
                    return None
        return current

    @staticmethod
    def _parse_path(expr: str) -> Tuple[Optional[str], List[Any]]:
        m = re.match(r"^([A-Za-z_][A-Za-z0-9_-]*)", expr)
        if not m:
            return None, []
        root = m.group(1)
        i = m.end()
        segments: List[Any] = []
        while i < len(expr):
            ch = expr[i]
            if ch == ".":
                m2 = re.match(r"\.([A-Za-z_][A-Za-z0-9_-]*)", expr[i:])
                if not m2:
                    break
                segments.append(m2.group(1))
                i += len(m2.group(0))
                continue
            if ch == "[":
                m3 = re.match(r"\[(\d+)\]", expr[i:])
                if not m3:
                    break
                segments.append(int(m3.group(1)))
                i += len(m3.group(0))
                continue
            break
        return root, segments

    def _stringify(self, value: Any, arr_join: str) -> str:
        if value is None:
            return ""
        if isinstance(value, (list, tuple)):
            return arr_join.join(self._stringify(item, arr_join) for item in value)
        if isinstance(value, dict):
            return json.dumps(value, ensure_ascii=False)
        return str(value)

    @staticmethod
    def _build_text_outputs(node: "TextNode", result: Any) -> Dict[str, Any]:
        out_params = getattr(node, "outParams", None) or []
        root_params = [p for p in out_params if not getattr(p, "parentId", None)]
        if not root_params:
            return {"output": result}

        outputs: Dict[str, Any] = {}
        for param in root_params:
            key = getattr(param, "name", None) or getattr(param, "fieldKey", None) or getattr(param, "id", None)
            if not key:
                continue
            outputs[key] = result
        return outputs

import json
from typing import Any, Dict, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import Node


class JsonToOutExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "jsonToOut"

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        log_inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            in_params = getattr(node, "inParams", None) or []
            out_params = getattr(node, "outParams", None) or []

            in_param = in_params[0] if in_params else None
            out_param = out_params[0] if out_params else None

            in_param_id = getattr(in_param, "id", None) if in_param else None
            in_param_name = getattr(in_param, "name", None) if in_param else None
            in_key = str(in_param_name).strip() if in_param_name is not None and str(in_param_name).strip() else "input"

            if in_param_id is not None and in_param_id in inputs:
                json_text = inputs.get(in_param_id)
            elif in_key in inputs:
                json_text = inputs.get(in_key)
            elif "input" in inputs:
                json_text = inputs.get("input")
            else:
                json_text = None
            log_inputs = {in_key: json_text}
            if not isinstance(json_text, str):
                raise TypeError("jsonToOut input must be a JSON string")

            value = json.loads(json_text)

            def _norm_str(raw: Any) -> str:
                if raw is None:
                    return ""
                try:
                    s = str(raw)
                except Exception:
                    return ""
                return s.strip()

            def _param_out_name(param: Any, default: str = "") -> str:
                name = _norm_str(getattr(param, "name", None))
                if name:
                    return name
                field_key = _norm_str(getattr(param, "fieldKey", None))
                if field_key:
                    return field_key
                return default

            outputs: Dict[str, Any] = {}
            if not out_params:
                outputs["output"] = value
            else:
                out_params_by_id = {
                    str(getattr(p, "id")): p for p in out_params if getattr(p, "id", None) is not None
                }
                children_by_parent: Dict[str, list] = {}
                for p in out_params:
                    parent_id = getattr(p, "parentId", None)
                    if parent_id is None:
                        continue
                    parent_id_str = _norm_str(parent_id)
                    if not parent_id_str:
                        continue
                    children_by_parent.setdefault(parent_id_str, []).append(p)

                def _source_get(src: Any, key: str) -> Any:
                    if src is None or not key:
                        return None
                    if isinstance(src, dict):
                        return src.get(key)
                    if isinstance(src, list) and key.isdigit():
                        idx = int(key)
                        return src[idx] if 0 <= idx < len(src) else None
                    return None

                def _build_mapped(param: Any, src: Any) -> Any:
                    pid = getattr(param, "id", None)
                    pid_str = _norm_str(pid)
                    children = children_by_parent.get(pid_str, []) if pid_str else []
                    if not children:
                        return src

                    obj: Dict[str, Any] = {}
                    for child in children:
                        child_out_name = _param_out_name(child)
                        if not child_out_name:
                            continue

                        source_key = _norm_str(getattr(child, "fieldKey", None)) or _norm_str(
                            getattr(child, "name", None)
                        )
                        child_src = _source_get(src, source_key)
                        obj[child_out_name] = _build_mapped(child, child_src)
                    return obj

                roots = [p for p in out_params if not getattr(p, "parentId", None)]
                if roots:
                    for p in roots:
                        out_name = _param_out_name(p)
                        if not out_name:
                            continue
                        outputs[out_name] = _build_mapped(p, value)
                else:
                    out_name = _param_out_name(out_param, default="output")
                    outputs[out_name] = _build_mapped(out_param, value)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs or inputs)

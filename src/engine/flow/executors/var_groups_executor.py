import re
from typing import Any, Dict, List, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..context.scope import Scope
from ..core.models import ExecutionStatus, NodeExecutionResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Node


_INT_PATTERN = re.compile(r"^-?\d+$")
_FLOAT_PATTERN = re.compile(r"^-?\d+(\.\d+)?$")


class VarGroupsExecutor(BaseNodeExecutor):
    def _get_attr(self, obj: Any, key: str, default: Any = None) -> Any:
        if obj is None:
            return default
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _as_list(self, value: Any) -> List[Any]:
        if value is None:
            return []
        if isinstance(value, list):
            return value
        if isinstance(value, tuple):
            return list(value)
        if isinstance(value, dict):
            return list(value.values())
        if isinstance(value, (set, frozenset)):
            return list(value)
        return [value]

    @property
    def node_type(self) -> str:
        return "variableGroups"

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        resolved_inputs: Dict[str, Any] = {}
        log_inputs: Dict[str, Any] = {}
        try:
            resolved_inputs = self.prepare_inputs(node, context)
            log_inputs = self._build_inputs_by_name(node, resolved_inputs)

            groups = self._as_list(getattr(node, "groups", None))
            aggregation_type = getattr(node, "aggregationType", None) or "firstNotNullValue"

            for group in groups:
                group_id = self._get_attr(group, "id", None)
                if not group_id:
                    continue

                in_param_ids = self._as_list(self._get_attr(group, "inParamIds", None))
                if not in_param_ids:
                    in_params = self._as_list(getattr(node, "inParams", None))
                    in_param_ids = [
                        self._get_attr(p, "id", None) or self._get_attr(p, "name", None)
                        for p in in_params
                        if self._get_attr(p, "id", None) or self._get_attr(p, "name", None)
                    ]
                values = [self._resolve_group_input(node, context, resolved_inputs, pid) for pid in in_param_ids]
                agg_value = self._aggregate(values, aggregation_type)
                context.set_variable(str(group_id), agg_value, Scope.FLOW)
                group_name = self._get_attr(group, "name", None)
                if group_name is not None and str(group_name).strip():
                    context.set_variable(str(group_name).strip(), agg_value, Scope.FLOW)

            outputs = self._build_outputs(node, context, resolved_inputs)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs or resolved_inputs)

    def _build_inputs_by_name(self, node: Any, resolved_inputs: Dict[str, Any]) -> Dict[str, Any]:
        inputs_by_name: Dict[str, Any] = {}
        in_params = self._as_list(getattr(node, "inParams", None))
        for param in in_params:
            param_id = self._get_attr(param, "id", None)
            param_name = self._get_attr(param, "name", None) or param_id
            if not param_name:
                continue

            if param_id is not None and param_id in resolved_inputs:
                inputs_by_name[str(param_name)] = resolved_inputs[param_id]
                continue

            if param_name in resolved_inputs:
                inputs_by_name[str(param_name)] = resolved_inputs[param_name]

        return inputs_by_name

    def _resolve_group_input(
        self,
        node: Any,
        context: ExecutionContext,
        resolved_inputs: Dict[str, Any],
        in_param_id: Any,
    ) -> Any:
        if in_param_id in resolved_inputs:
            return resolved_inputs[in_param_id]

        key = str(in_param_id).strip() if in_param_id is not None else ""
        if key and key in resolved_inputs:
            return resolved_inputs[key]

        in_params = self._as_list(getattr(node, "inParams", None))
        for p in in_params:
            p_id = self._get_attr(p, "id", None)
            p_name = self._get_attr(p, "name", None)

            matched = False
            if p_id is not None and (p_id == in_param_id or str(p_id) == key):
                matched = True
            elif p_name is not None and str(p_name).strip() == key:
                matched = True

            if matched:
                if p_id is not None and p_id in resolved_inputs:
                    return resolved_inputs[p_id]
                
                name_key = str(p_name).strip() if p_name is not None else ""
                if name_key and name_key in resolved_inputs:
                    return resolved_inputs[name_key]
                
                var_ref = self._get_attr(p, "varRef", None)
                if var_ref is not None:
                    v = context.resolve_var_ref(var_ref)
                    if v is not None:
                        return v
                raw_value = self._get_attr(p, "value", None)
                if raw_value is not None:
                    v2 = context.resolve_value(raw_value)
                    if v2 is not None:
                        return v2
                
                if name_key:
                    val = context.get_variable(name_key)
                    if val is not None:
                        return val
                
                break

        if key:
            return context.get_variable(key)
        return None

    def _build_outputs(self, node: Any, context: ExecutionContext, inputs: Dict[str, Any]) -> Dict[str, Any]:
        outputs: Dict[str, Any] = {}
        out_params = self._as_list(getattr(node, "outParams", None))
        if not out_params:
            return outputs

        for param in out_params:
            param_id = self._get_attr(param, "id", None)
            param_name = self._get_attr(param, "name", None)
            out_key = (
                str(param_name).strip()
                if param_name is not None and str(param_name).strip()
                else str(param_id)
            )
            if not param_id:
                continue

            if param_id in inputs:
                outputs[out_key] = inputs[param_id]
                continue

            var_ref = self._get_attr(param, "varRef", None)
            if var_ref is not None:
                outputs[out_key] = context.resolve_var_ref(var_ref)
                continue

            value = self._get_attr(param, "value", None)
            if value is not None:
                outputs[out_key] = context.resolve_value(value)
                continue

            outputs[out_key] = context.get_variable(param_id)

        return outputs

    def _aggregate(self, values: List[Any], aggregation_type: str) -> Any:
        agg = (aggregation_type or "firstNotNullValue").strip()
        if agg == "firstNotNullValue":
            for v in values:
                if not self._is_empty(v):
                    return v
            return None

        valid = [v for v in values if not self._is_empty(v)]
        if not valid:
            return None

        if agg == "max":
            return max(self._coerce_scalar(v) for v in valid)
        if agg == "min":
            return min(self._coerce_scalar(v) for v in valid)

        raise ValueError(i18n_t("errors.unsupported_aggregationtype", detail=aggregation_type))

    def _coerce_scalar(self, value: Any) -> Any:
        if not isinstance(value, str):
            return value
        text = value.strip()
        if _INT_PATTERN.fullmatch(text):
            try:
                return int(text)
            except Exception:
                return value
        if _FLOAT_PATTERN.fullmatch(text):
            try:
                return float(text)
            except Exception:
                return value
        return value

    def _is_empty(self, value: Any) -> bool:
        if value is None:
            return True
        if isinstance(value, str):
            return value.strip() == ""
        if isinstance(value, (list, tuple, dict, set)):
            return len(value) == 0
        return False

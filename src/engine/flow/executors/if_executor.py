import re
from typing import Any, Dict, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import IfNode


_INT_PATTERN = re.compile(r"^-?\d+$")
_FLOAT_PATTERN = re.compile(r"^-?\d+(\.\d+)?$")


class IfExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "if"

    async def execute(
        self,
        node: "IfNode",
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        resolved_inputs: Dict[str, Any] = {}
        try:
            resolved_inputs = self.prepare_inputs(node, context)
            inputs_by_name = self._build_inputs_by_name(node, resolved_inputs)
            eval_scope = dict(resolved_inputs)
            eval_scope.update(inputs_by_name)

            branch_key = self._select_branch_key(node, eval_scope, context)

            outputs = {
                "branchKey": branch_key,
                "branch": "false" if branch_key == "else" else "true",
            }

            log_inputs = inputs_by_name if inputs_by_name else resolved_inputs
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, resolved_inputs)

    def _build_inputs_by_name(
        self,
        node: "IfNode",
        resolved_inputs: Dict[str, Any],
    ) -> Dict[str, Any]:
        inputs_by_name: Dict[str, Any] = {}
        in_params = getattr(node, "inParams", None) or []
        for param in in_params:
            param_id = getattr(param, "id", None)
            param_name = getattr(param, "name", None) or param_id
            if not param_name:
                continue

            if param_id is not None and param_id in resolved_inputs:
                inputs_by_name[param_name] = resolved_inputs[param_id]
                continue

            if param_name in resolved_inputs:
                inputs_by_name[param_name] = resolved_inputs[param_name]

        return inputs_by_name

    def _get_obj_value(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _select_branch_key(
        self,
        node: "IfNode",
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> str:
        conditions = getattr(node, "conditions", None) or []
        for condition in conditions:
            if self._evaluate_condition(condition, scope, context):
                condition_id = self._get_obj_value(condition, "id")
                return condition_id or "else"
        return "else"

    def _evaluate_condition(
        self,
        condition: Any,
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> bool:
        items = self._get_obj_value(condition, "items") or []
        if not items:
            return False

        logic_op = (self._get_obj_value(condition, "logicOperation") or "and").lower()
        results = []
        for item in items:
            value = self._resolve_operand(self._get_obj_value(item, "value"), scope, context)
            compare_value = self._resolve_operand(
                self._get_obj_value(item, "compareValue"), scope, context
            )
            operation = self._get_obj_value(item, "operation") or "equal"
            results.append(self._compare(value, compare_value, operation))

        if logic_op == "or":
            return any(results)
        return all(results)

    def _resolve_operand(
        self,
        raw: Any,
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> Any:
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        text = raw.strip()
        if text.startswith("$") and len(text) > 1:
            key = text[1:]
            if key in scope:
                return scope[key]

        return context.resolve_value(text)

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

    def _compare(self, value: Any, compare_value: Any, operation: str) -> bool:
        try:
            op = (operation or "").strip()
            if op == "contain":
                return str(compare_value) in str(value) if value is not None and compare_value is not None else False
            if op == "notContain":
                return (
                    str(compare_value) not in str(value)
                    if value is not None and compare_value is not None
                    else True
                )

            a = self._coerce_scalar(value)
            b = self._coerce_scalar(compare_value)

            if op == "equal":
                return a == b
            if op == "notEqual":
                return a != b
            if op == "greater":
                return a > b
            if op == "less":
                return a < b
            if op == "greaterOrEqual":
                return a >= b
            if op == "lessOrEqual":
                return a <= b

            return False
        except Exception:
            return False

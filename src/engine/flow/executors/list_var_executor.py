import re
from functools import cmp_to_key
from typing import Any, Dict, List, Optional, TYPE_CHECKING, Tuple

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import Node


_INT_PATTERN = re.compile(r"^-?\d+$")
_FLOAT_PATTERN = re.compile(r"^-?\d+(\.\d+)?$")


class ListVarExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "listVar"

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        resolved_inputs: Dict[str, Any] = {}
        log_inputs: Dict[str, Any] = {}
        try:
            resolved_inputs = self.prepare_inputs(node, context)
            inputs_by_name = self._build_inputs_by_name(node, resolved_inputs)
            log_inputs = dict(inputs_by_name) if inputs_by_name else dict(resolved_inputs)

            arr = self._pick_input_list(node, resolved_inputs, inputs_by_name)
            result_list = list(arr) if isinstance(arr, (list, tuple)) else []

            result_list = [x for x in result_list if self._pass_conditions(node, x, context)]

            sortable = bool(getattr(node, "sortable", False))
            sort_defs = getattr(node, "sort", None) or []
            if sortable and sort_defs and len(result_list) > 1:
                result_list = self._sort_list(result_list, sort_defs)

            if bool(getattr(node, "topNEnable", False)):
                top_n = self._safe_int(getattr(node, "topN", 0), default=0)
                result_list = result_list[: max(0, top_n)]

            if bool(getattr(node, "indexNEnable", False)):
                index_n = self._safe_int(getattr(node, "indexN", 0), default=0)
                idx = index_n - 1
                result_list = [result_list[idx]] if 0 <= idx < len(result_list) else []

            first_record = result_list[0] if result_list else None
            last_record = result_list[-1] if result_list else None

            raw = self._build_raw_result(node, result_list, first_record, last_record)
            outputs = self.build_outputs(node, raw)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs or resolved_inputs)

    def _build_inputs_by_name(self, node: Any, resolved_inputs: Dict[str, Any]) -> Dict[str, Any]:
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

    def _pick_input_list(
        self,
        node: Any,
        resolved_inputs: Dict[str, Any],
        inputs_by_name: Dict[str, Any],
    ) -> Any:
        if "input" in resolved_inputs:
            return resolved_inputs.get("input")
        if "input" in inputs_by_name:
            return inputs_by_name.get("input")
        in_params = getattr(node, "inParams", None) or []
        if in_params:
            first_id = getattr(in_params[0], "id", None)
            if first_id is not None and first_id in resolved_inputs:
                return resolved_inputs[first_id]
            first_name = getattr(in_params[0], "name", None)
            if first_name and first_name in inputs_by_name:
                return inputs_by_name[first_name]
        return None

    def _build_raw_result(
        self,
        node: Any,
        result_list: List[Any],
        first_record: Any,
        last_record: Any,
    ) -> Dict[str, Any]:
        out_params = getattr(node, "outParams", None) or []
        root_params = [p for p in out_params if not getattr(p, "parentId", None)]

        def select_key(candidates: List[str]) -> Optional[str]:
            for p in root_params:
                name = getattr(p, "name", None)
                if name in candidates:
                    return getattr(p, "id", None)
            return None

        result_id = select_key(["result"]) or (getattr(root_params[0], "id", None) if root_params else "result")
        first_id = select_key(["first_record", "firstRecord"]) or (getattr(root_params[1], "id", None) if len(root_params) > 1 else "first_record")
        last_id = select_key(["last_record", "lastRecord"]) or (getattr(root_params[2], "id", None) if len(root_params) > 2 else "last_record")

        raw: Dict[str, Any] = {
            str(result_id): result_list,
            str(first_id): first_record,
            str(last_id): last_record,
            "result": result_list,
            "first_record": first_record,
            "last_record": last_record,
        }
        return raw

    def _pass_conditions(self, node: Any, item: Any, context: ExecutionContext) -> bool:
        conditions = getattr(node, "conditions", None) or []
        if not conditions:
            return True

        logic_op = (getattr(node, "conditionsLogicOperation", None) or "and").lower()
        results = [self._evaluate_condition(cond, item, context) for cond in conditions]
        if logic_op == "or":
            return any(results)
        return all(results)

    def _get_obj_value(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _evaluate_condition(self, condition: Any, item: Any, context: ExecutionContext) -> bool:
        items = self._get_obj_value(condition, "items") or []
        if not items:
            return True

        logic_op = (self._get_obj_value(condition, "logicOperation") or "and").lower()
        results: List[bool] = []
        for it in items:
            value = self._resolve_operand(self._get_obj_value(it, "value"), item, context)
            compare_value = self._resolve_operand(self._get_obj_value(it, "compareValue"), item, context)
            operation = self._get_obj_value(it, "operation") or "equal"
            results.append(self._compare(value, compare_value, operation))

        if logic_op == "or":
            return any(results)
        return all(results)

    def _resolve_operand(self, raw: Any, item: Any, context: ExecutionContext) -> Any:
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        text = raw.strip()
        if text.startswith("$") and len(text) > 1:
            expr = text[1:]
            resolved = self._resolve_input_x(expr, item)
            if resolved is not None or expr.startswith("input[x]"):
                return resolved

            v = context.get_variable(expr)
            if v is not None:
                return v

        return context.resolve_value(text)

    def _resolve_input_x(self, expr: str, item: Any) -> Any:
        if not expr.startswith("input[x]"):
            return None
        rest = expr[len("input[x]") :]
        if not rest:
            return item
        if rest.startswith("."):
            return self._get_by_dot_path(item, rest[1:])
        return item

    def _get_by_dot_path(self, obj: Any, path: str) -> Any:
        current = obj
        for part in [p for p in path.split(".") if p]:
            if current is None:
                return None
            if isinstance(current, dict):
                current = current.get(part)
            elif hasattr(current, part):
                current = getattr(current, part)
            else:
                return None
        return current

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

    def _sort_list(self, items: List[Any], sort_defs: List[Any]) -> List[Any]:
        parsed: List[Tuple[str, bool]] = []
        for s in sort_defs:
            field = self._get_obj_value(s, "field")
            if not field:
                continue
            direction = (self._get_obj_value(s, "sort") or "asc").lower()
            parsed.append((str(field), direction == "desc"))

        if not parsed:
            return items

        def cmp(a: Any, b: Any) -> int:
            for field, desc in parsed:
                va = self._get_by_dot_path(a, field)
                vb = self._get_by_dot_path(b, field)

                if va is None and vb is None:
                    continue
                if va is None:
                    return 1
                if vb is None:
                    return -1

                aa = self._coerce_scalar(va)
                bb = self._coerce_scalar(vb)
                try:
                    if aa < bb:
                        c = -1
                    elif aa > bb:
                        c = 1
                    else:
                        c = 0
                except Exception:
                    sa = str(aa)
                    sb = str(bb)
                    if sa < sb:
                        c = -1
                    elif sa > sb:
                        c = 1
                    else:
                        c = 0

                if c != 0:
                    return -c if desc else c
            return 0

        return sorted(items, key=cmp_to_key(cmp))

    def _safe_int(self, value: Any, default: int = 0) -> int:
        try:
            if value is None:
                return default
            if isinstance(value, bool):
                return int(value)
            if isinstance(value, int):
                return value
            if isinstance(value, float):
                return int(value)
            if isinstance(value, str):
                text = value.strip()
                if not text:
                    return default
                return int(float(text))
            return int(value)
        except Exception:
            return default

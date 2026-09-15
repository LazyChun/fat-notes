import json
from typing import Any, Dict, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import Node


class InToJsonExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "inToJson"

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
            in_key = (
                str(in_param_name).strip()
                if in_param_name is not None and str(in_param_name).strip()
                else "input"
            )

            out_param_name = getattr(out_param, "name", None) if out_param else None
            out_key = (
                str(out_param_name).strip()
                if out_param_name is not None and str(out_param_name).strip()
                else "output"
            )

            if in_param_id is not None and in_param_id in inputs:
                value = inputs.get(in_param_id)
            elif in_key in inputs:
                value = inputs.get(in_key)
            elif "input" in inputs:
                value = inputs.get("input")
            else:
                value = None
            log_inputs = {in_key: value}
            json_text = json.dumps(value, ensure_ascii=False)

            outputs: Dict[str, Any] = {out_key: json_text}

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs or inputs)

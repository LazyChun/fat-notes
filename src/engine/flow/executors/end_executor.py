# End node executor
import time
from typing import TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext, NodeOutput

if TYPE_CHECKING:
    from c_types.Flow import EndNode, Flow


# Agent 流程固定输出变量名
AGENT_RESULT_VAR_NAME = "result"


class EndExecutor(BaseNodeExecutor):
    """
    Executor for end nodes.

    The end node is the exit point of a workflow. It:
    - Collects outputs from predecessor nodes via inParams
    - Defines the final output format via outParams
    - Marks the workflow as complete

    当 flow.flowRole == "agent" 时，end 节点固定输出一个名为 result、
    类型为 number 的变量（由 fat-monitor Agent 标记）。该变量作为 AI 检测
    规则的判定值来源，不可被用户修改。
    """

    @property
    def node_type(self) -> str:
        return "end"

    def _is_agent_flow(self, context: ExecutionContext) -> bool:
        """判断当前 flow 是否为 Agent 流程。"""
        flow = getattr(context, "flow", None)
        if flow is None:
            return False
        return getattr(flow, "flowRole", None) == "agent"

    def _coerce_result_number(self, val) -> float:
        """将值强制转换为 number；无法转换时返回 0.0。"""
        if val is None:
            return 0.0
        if isinstance(val, bool):
            return 1.0 if val else 0.0
        if isinstance(val, (int, float)):
            return float(val)
        if isinstance(val, str):
            try:
                return float(val)
            except (ValueError, TypeError):
                return 0.0
        return 0.0

    async def execute(
        self,
        node: 'EndNode',
        context: ExecutionContext
    ) -> NodeExecutionResult:
        """
        Execute the end node.

        1. Parse inParams and collect values from predecessor nodes
        2. Build final outParams output
        3. Mark flow as completed
        4. Return execution result

        Args:
            node: The end node to execute
            context: The execution context

        Returns:
            NodeExecutionResult with final outputs
        """
        inputs = {}
        try:
            is_agent_flow = self._is_agent_flow(context)

            # 1. Prepare inputs from predecessor nodes
            # Note: prepare_inputs returns a dict with both ID and Name keys (if name exists)
            raw_inputs = self.prepare_inputs(node, context)

            # 2. Build outputs and clean inputs
            # We want both inputs and outputs to use Name keys primarily to avoid UUIDs in user view
            outputs = {
                "completed": True,
                "timestamp": time.time()
            }
            inputs = {}

            # Use inParams for output as requested, and use param.name as key
            for param in (node.inParams or []):
                param_id = param.id
                param_name = param.name

                # Get value from raw_inputs (collected from predecessor nodes)
                if param_id in raw_inputs:
                    val = raw_inputs[param_id]

                    # Use name as key if available, otherwise fallback to id
                    key = param_name if param_name else param_id

                    outputs[key] = val
                    inputs[key] = val

            # 2.5 Agent 流程：确保输出包含 result (number) 变量。
            # Agent 流程的 end 节点固定输出 result，类型为 number。
            # - 若用户已配置名为 result 的 inParam，则使用其收集到的值（强制转 number）
            # - 若用户未配置（理论上不会发生，因为前端会自动添加默认 inParam），
            #   则输出 0.0 兜底，避免 AI 检测规则无法提取判定值
            if is_agent_flow and AGENT_RESULT_VAR_NAME not in outputs:
                outputs[AGENT_RESULT_VAR_NAME] = 0.0
                inputs[AGENT_RESULT_VAR_NAME] = 0.0
            elif is_agent_flow:
                outputs[AGENT_RESULT_VAR_NAME] = self._coerce_result_number(
                    outputs[AGENT_RESULT_VAR_NAME]
                )
                inputs[AGENT_RESULT_VAR_NAME] = outputs[AGENT_RESULT_VAR_NAME]

            # 2.6 Store node output
            context.set_node_output(node.id, NodeOutput(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs
            ))

            # 3. Return success result
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
                logs=[f"End node executed with {len(outputs)} outputs"]
            )

        except Exception as e:
            return self.handle_error(e, node, context, inputs)

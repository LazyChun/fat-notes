from typing import TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import NodeExecutionResult
from ..error.exceptions import LoopBreakSignal

if TYPE_CHECKING:
    from c_types.Flow import Node


class EndLoopExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "endLoop"

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        raise LoopBreakSignal(node_id=getattr(node, "id", None))

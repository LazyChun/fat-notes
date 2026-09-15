import asyncio
from typing import TYPE_CHECKING, Optional

try:
    import pyautogui
except ImportError:
    pyautogui = None

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import ScScrollNode


class ScScrollExecutor(BaseNodeExecutor):
    """鼠标滚轮节点执行器"""
    node_type = "scScroll"

    async def execute(self, node: "ScScrollNode", context: ExecutionContext) -> NodeExecutionResult:
        if pyautogui is None:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=ImportError("PyAutoGUI is required for scroll operations")
            )

        # 1. 准备参数
        inputs = self.prepare_inputs(node, context)

        scroll_type = inputs.get("scrollType", node.scrollType)
        orientation = inputs.get("orientation", node.orientation)
        direction = inputs.get("direction", node.direction)
        amount = int(inputs.get("amount", node.amount))
        duration = int(inputs.get("duration", node.duration) or 0)

        # 确定滚动的正负值
        # Vertical: up(+), down(-)
        # Horizontal: right(+), left(-)
        signed_amount = amount
        if orientation == "vertical":
            if direction == "down":
                signed_amount = -amount
        else:  # horizontal
            if direction == "left":
                signed_amount = -amount

        try:
            if scroll_type == "smooth" and duration > 0:
                await self._smooth_scroll(orientation, signed_amount, duration)
            else:
                self._instant_scroll(orientation, signed_amount)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, inputs=inputs)
        except Exception as e:
            return NodeExecutionResult(status=ExecutionStatus.FAILED, error=e)

    def _instant_scroll(self, orientation: str, amount: int):
        if orientation == "vertical":
            pyautogui.scroll(amount)
        else:
            # hscroll is supported on Windows/Linux/macOS in newer pyautogui versions
            # If not supported, it might throw AttributeError, but standard pyautogui has it.
            pyautogui.hscroll(amount)

    async def _smooth_scroll(self, orientation: str, total_amount: int, duration_ms: int):
        # 模拟平滑滚动
        # 将总滚动量分摊到 duration 时间内
        # 假设每次滚动间隔约 20ms (50Hz)
        step_interval_ms = 20
        steps = max(1, int(duration_ms / step_interval_ms))
        
        step_amount = total_amount / steps
        
        accumulated_scroll = 0.0
        current_scrolled = 0
        
        for _ in range(steps):
            start_time = asyncio.get_event_loop().time()
            
            accumulated_scroll += step_amount
            # 计算当前步应该滚动的整数值（增量）
            target_scrolled = int(accumulated_scroll)
            to_scroll = target_scrolled - current_scrolled
            
            if to_scroll != 0:
                self._instant_scroll(orientation, to_scroll)
                current_scrolled += to_scroll
            
            # 计算实际需要等待的时间，减去执行时间
            elapsed = asyncio.get_event_loop().time() - start_time
            wait_time = (step_interval_ms / 1000.0) - elapsed
            if wait_time > 0:
                await asyncio.sleep(wait_time)
            
        # 最后的补齐
        remaining = total_amount - current_scrolled
        if remaining != 0:
            self._instant_scroll(orientation, remaining)

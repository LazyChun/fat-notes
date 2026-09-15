import asyncio
from typing import TYPE_CHECKING

try:
    import pyautogui
except ImportError:
    pyautogui = None

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import ScKeyboardClickNode

class ScKeyboardClickExecutor(BaseNodeExecutor):
    """键盘点击节点执行器"""
    node_type = "scKeyboardClick"

    async def execute(self, node: 'ScKeyboardClickNode', context: ExecutionContext) -> NodeExecutionResult:
        if not pyautogui:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=ImportError("PyAutoGUI is required for keyboard operations")
            )

        # 1. 准备参数
        # 尝试解析变量 (如果 key 是 ${var} 格式)
        key = context.resolve_value(node.key)
        key = str(key) if key is not None else ""
        
        action = node.action
        modifiers = node.modifiers or []
        duration = (node.duration or 0) / 1000.0  # 转换为秒
        repeat = node.repeatCount or 1

        try:
            # 2. 执行键盘动作
            for _ in range(repeat):
                # 处理修饰键按下
                for mod in modifiers:
                    pyautogui.keyDown(mod)
                
                # 执行主按键动作
                if action == "click":
                    if duration > 0:
                        pyautogui.keyDown(key)
                        await asyncio.sleep(duration)
                        pyautogui.keyUp(key)
                    else:
                        pyautogui.press(key)
                elif action == "press":
                    pyautogui.keyDown(key)
                elif action == "release":
                    pyautogui.keyUp(key)
                
                # 处理修饰键松开（逆序）
                for mod in reversed(modifiers):
                    pyautogui.keyUp(mod)
                
                # 如果有重复，适当间隔
                if repeat > 1:
                    await asyncio.sleep(0.1)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS)

        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=e
            )

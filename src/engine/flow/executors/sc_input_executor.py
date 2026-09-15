import asyncio
from typing import TYPE_CHECKING

try:
    import pyautogui
except ImportError:
    pyautogui = None

try:
    import pyperclip
except ImportError:
    pyperclip = None

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import ScInputNode

class ScInputExecutor(BaseNodeExecutor):
    """文本输入节点执行器"""
    node_type = "scInput"

    async def execute(self, node: 'ScInputNode', context: ExecutionContext) -> NodeExecutionResult:
        # 1. 解析参数
        text = context.resolve_value(node.text)
        if text is None:
            text = ""
        else:
            text = str(text)
            
        interval = node.interval or 0
        paste_mode = node.pasteMode or False
        repeat_count = node.repeatCount or 1

        if not pyautogui:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=ImportError("PyAutoGUI is required for input operations")
            )

        try:
            # 2. 执行输入操作
            for _ in range(repeat_count):
                if paste_mode:
                    if not pyperclip:
                        return NodeExecutionResult(
                            status=ExecutionStatus.FAILED,
                            error=ImportError("pyperclip is required for pasteMode")
                        )
                    # 剪贴板粘贴模式
                    pyperclip.copy(text)
                    # 粘贴
                    pyautogui.hotkey('ctrl', 'v')
                else:
                    # 键盘敲击模式
                    if interval > 0:
                        pyautogui.write(text, interval=interval/1000.0)
                    else:
                        pyautogui.write(text)
                
                # 如果有多次重复，建议稍作等待，防止操作过快
                if repeat_count > 1:
                     await asyncio.sleep(0.1)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS)
            
        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=e
            )

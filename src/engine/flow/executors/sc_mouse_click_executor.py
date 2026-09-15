import asyncio
import sys
from typing import TYPE_CHECKING, Optional, List, Dict, Any

try:
    import pyautogui
except ImportError:
    pyautogui = None

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import ScMouseClickNode


def _to_int(value: Any) -> Optional[int]:
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value)
    if isinstance(value, str):
        v = value.strip()
        if not v:
            return None
        try:
            return int(v)
        except Exception:
            try:
                return int(float(v))
            except Exception:
                return None
    try:
        return int(value)
    except Exception:
        return None


class ScMouseClickExecutor(BaseNodeExecutor):
    """鼠标点击节点执行器"""
    
    @property
    def node_type(self) -> str:
        return "scMouseClick"

    async def execute(self, node: "ScMouseClickNode", context: ExecutionContext) -> NodeExecutionResult:
        if pyautogui is None:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=ImportError("PyAutoGUI is required for mouse operations")
            )

        # 1. 准备参数
        # 优先使用 prepare_inputs 解析后的参数，如果找不到则使用节点属性
        # 注意：prepare_inputs 解析的是 inParams，而文档中定义的属性是节点的一级属性
        # 通常 Flow 引擎会将 inParams 映射到 inputs 字典中
        # 对于直接定义在节点上的属性，我们需要结合 inputs 和 node 属性来获取
        
        # 解析输入参数 (如果有的话)
        inputs = self.prepare_inputs(node, context)
        
        # 获取属性值，优先从 inputs 获取（如果被定义为输入参数），否则从 node 属性获取
        button = inputs.get("button", getattr(node, "button", "left"))
        click_type = inputs.get("clickType", getattr(node, "clickType", "click"))
        pos_type = inputs.get("posType", getattr(node, "posType", "current"))
        
        modifiers = inputs.get("modifiers", getattr(node, "modifiers", None))
        
        # 坐标处理
        x = inputs["x"] if "x" in inputs else getattr(node, "x", None)
        y = inputs["y"] if "y" in inputs else getattr(node, "y", None)
        
        delay_after = (
            inputs["delayAfter"] if "delayAfter" in inputs else getattr(node, "delayAfter", None)
        )

        try:
            # 1. 处理坐标
            if pos_type == "custom":
                x_v = context.resolve_value(x) if isinstance(x, str) else x
                y_v = context.resolve_value(y) if isinstance(y, str) else y
                target_x = _to_int(x_v)
                target_y = _to_int(y_v)
                if target_x is not None and target_y is not None:
                    pyautogui.moveTo(target_x, target_y)
            
            # 2. 处理修饰键 (按下)
            if modifiers:
                for mod in modifiers:
                    pyautogui.keyDown(mod)
            
            # 3. 执行点击操作
            if click_type == "click":
                pyautogui.click(button=button)
            elif click_type == "doubleClick":
                pyautogui.doubleClick(button=button)
            elif click_type == "down":
                pyautogui.mouseDown(button=button)
            elif click_type == "up":
                pyautogui.mouseUp(button=button)
            
            # 4. 处理修饰键 (释放)
            if modifiers:
                for mod in reversed(modifiers):
                    pyautogui.keyUp(mod)

            # 5. 处理延时
            delay_after_v = (
                context.resolve_value(delay_after) if isinstance(delay_after, str) else delay_after
            )
            delay_after_ms = _to_int(delay_after_v)
            if delay_after_ms is not None and delay_after_ms > 0:
                await asyncio.sleep(delay_after_ms / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS)

        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=e
            )

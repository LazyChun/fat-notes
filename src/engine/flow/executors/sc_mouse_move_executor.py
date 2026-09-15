import asyncio
import random
from typing import TYPE_CHECKING, Any, Dict

try:
    import pyautogui
except ImportError:
    pyautogui = None

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import ScMouseMoveNode


class ScMouseMoveExecutor(BaseNodeExecutor):
    """鼠标移动节点执行器"""
    
    @property
    def node_type(self) -> str:
        return "scMouseMove"

    async def execute(self, node: "ScMouseMoveNode", context: ExecutionContext) -> NodeExecutionResult:
        if pyautogui is None:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=ImportError("PyAutoGUI is required for mouse operations")
            )

        def resolve_if_str(value: Any) -> Any:
            return context.resolve_value(value) if isinstance(value, str) else value

        def safe_bool(value: Any, default: bool = False) -> bool:
            if value is None:
                return default
            if isinstance(value, bool):
                return value
            if isinstance(value, (int, float)):
                return bool(value)
            if isinstance(value, str):
                s = value.strip().lower()
                if s in ("1", "true", "yes", "y", "on"):
                    return True
                if s in ("0", "false", "no", "n", "off", ""):
                    return False
            return default

        def safe_float(value: Any, default: float = 0.0, field: str = "") -> float:
            if value is None:
                return default
            if isinstance(value, bool):
                return float(int(value))
            if isinstance(value, (int, float)):
                return float(value)
            if isinstance(value, str):
                s = value.strip()
                if not s:
                    return default
                try:
                    return float(s)
                except Exception:
                    pass
            label = f" {field}" if field else ""
            raise ValueError(f"Invalid{label} value: {value!r}")

        def safe_int(value: Any, default: int = 0, field: str = "") -> int:
            if value is None:
                return default
            if isinstance(value, bool):
                return int(value)
            if isinstance(value, int):
                return value
            if isinstance(value, float):
                return int(value)
            if isinstance(value, str):
                s = value.strip()
                if not s:
                    return default
                try:
                    return int(s)
                except Exception:
                    try:
                        return int(float(s))
                    except Exception:
                        pass
            label = f" {field}" if field else ""
            raise ValueError(f"Invalid{label} value: {value!r}")

        # 1. 准备参数
        inputs = self.prepare_inputs(node, context)
        
        # 获取基础参数
        raw_x = inputs.get("x", getattr(node, "x", 0))
        raw_y = inputs.get("y", getattr(node, "y", 0))
        target_x = safe_int(resolve_if_str(raw_x), field="x")
        target_y = safe_int(resolve_if_str(raw_y), field="y")
        
        # 2. 处理随机偏移
        raw_add_offset = inputs.get("addOffset", getattr(node, "addOffset", False))
        add_offset = safe_bool(resolve_if_str(raw_add_offset), default=False)
        if add_offset:
            raw_x_offset = inputs.get("xOffset", getattr(node, "xOffset", 0))
            raw_y_offset = inputs.get("yOffset", getattr(node, "yOffset", 0))
            x_off = abs(safe_int(resolve_if_str(raw_x_offset), field="xOffset"))
            y_off = abs(safe_int(resolve_if_str(raw_y_offset), field="yOffset"))
            
            if x_off > 0:
                target_x += random.randint(-x_off, x_off)
            if y_off > 0:
                target_y += random.randint(-y_off, y_off)

        # 3. 执行移动
        move_type = inputs.get("moveType", getattr(node, "moveType", "instant"))
        move_type = str(move_type).strip() if move_type is not None else "instant"
        
        try:
            if move_type == "smooth":
                duration_ms = safe_float(
                    resolve_if_str(inputs.get("duration", getattr(node, "duration", 500))),
                    default=500.0,
                    field="duration",
                )
                duration_ms = max(0.0, duration_ms)
                # pyautogui.moveTo duration accepts seconds
                pyautogui.moveTo(target_x, target_y, duration=duration_ms/1000)
            else:
                pyautogui.moveTo(target_x, target_y)
        except Exception as e:
             return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=e
            )

        # 4. 执行后置延迟
        delay_after_action_raw = inputs.get(
            "delayAfterAction", getattr(node, "delayAfterAction", None)
        )
        if delay_after_action_raw is not None:
            delay_after = safe_float(
                resolve_if_str(delay_after_action_raw),
                default=0.0,
                field="delayAfterAction",
            )
            delay_unit = "ms"
        else:
            delay_after = safe_float(
                resolve_if_str(inputs.get("delayAfter", getattr(node, "delayAfter", 0))),
                default=0.0,
                field="delayAfter",
            )
            delay_unit = inputs.get("delayUnit", getattr(node, "delayUnit", "ms"))
            delay_unit = str(delay_unit).strip() if delay_unit is not None else "ms"

        if delay_after > 0:
            sleep_time = 0
            if delay_unit == "s":
                sleep_time = delay_after
            elif delay_unit == "min":
                sleep_time = delay_after * 60
            else:  # ms
                sleep_time = delay_after / 1000.0
                
            if sleep_time > 0:
                await asyncio.sleep(sleep_time)

        return NodeExecutionResult(status=ExecutionStatus.SUCCESS, inputs=inputs)

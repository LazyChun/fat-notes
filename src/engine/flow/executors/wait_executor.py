import asyncio
import random
from typing import Any, Dict, TYPE_CHECKING, Union

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import WaitNode


class WaitExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "wait"

    def validate(self, node: "WaitNode") -> ValidationResult:
        errors = []

        wait_type = getattr(node, "waitType", "fixed")
        if wait_type not in ("fixed", "random"):
            errors.append(f"Invalid waitType: {wait_type}")

        if wait_type == "random":
            random_range = getattr(node, "randomTimeRange", [])
            if not isinstance(random_range, (list, tuple)) or len(random_range) != 2:
                errors.append("randomTimeRange must be a list of 2 numbers")
            else:
                try:
                    min_t, max_t = float(random_range[0]), float(random_range[1])
                    if min_t < 0 or max_t < 0:
                        errors.append("randomTimeRange values must be >= 0")
                    # Warning: Validation logic might strictly enforce min <= max, 
                    # but runtime handles swap. Let's enforce it here for correctness.
                    if min_t > max_t:
                        errors.append("randomTimeRange min must be <= max")
                except (ValueError, TypeError):
                    errors.append("randomTimeRange must contain numbers")
        else:
            raw_time = getattr(node, "time", 0)
            try:
                time_val = int(raw_time or 0)
            except Exception:
                time_val = None
                errors.append(f"Invalid time: {raw_time}")

            if time_val is not None and time_val < 0:
                errors.append("WaitNode.time must be >= 0")

        unit = str(getattr(node, "timeUnit", "s") or "s").strip()
        if unit not in {"ms", "s", "m", "h", "d"}:
            errors.append(f"Unsupported timeUnit: {unit}")

        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "WaitNode", context: ExecutionContext) -> NodeExecutionResult:
        wait_type = getattr(node, "waitType", "fixed")
        inputs: Dict[str, Any] = {
            "waitType": wait_type,
            "timeUnit": getattr(node, "timeUnit", None),
        }
        
        if wait_type == "random":
             inputs["randomTimeRange"] = getattr(node, "randomTimeRange", None)
        else:
             inputs["time"] = getattr(node, "time", None)

        try:
            unit = str(getattr(node, "timeUnit", "s") or "s").strip()
            wait_type = getattr(node, "waitType", "fixed")
            
            seconds = 0.0
            actual_time = 0.0

            if wait_type == "random":
                random_range = getattr(node, "randomTimeRange", [])
                if isinstance(random_range, (list, tuple)) and len(random_range) >= 2:
                    min_t = float(random_range[0])
                    max_t = float(random_range[1])
                    
                    min_t = max(0.0, min_t)
                    max_t = max(0.0, max_t)
                    
                    if min_t > max_t:
                        min_t, max_t = max_t, min_t
                        
                    val = random.uniform(min_t, max_t)
                    actual_time = val
                    seconds = self._to_seconds(val, unit)
            else:
                time_val = int(getattr(node, "time", 0) or 0)
                if time_val < 0:
                    raise ValueError(i18n_t("errors.waitnode_time_must_be_0"))
                actual_time = float(time_val)
                seconds = self._to_seconds(time_val, unit)

            if seconds > 0:
                await asyncio.sleep(seconds)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={
                    "actualTime": round(actual_time, 3),
                    "seconds": round(seconds, 3),
                    "timeUnit": unit,
                },
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    @staticmethod
    def _to_seconds(time_val: Union[int, float], unit: str) -> float:
        if unit == "ms":
            return float(time_val) / 1000.0
        if unit == "s":
            return float(time_val)
        if unit == "m":
            return float(time_val) * 60.0
        if unit == "h":
            return float(time_val) * 60.0 * 60.0
        if unit == "d":
            return float(time_val) * 24.0 * 60.0 * 60.0
        raise ValueError(i18n_t("errors.unsupported_timeunit", detail=unit))

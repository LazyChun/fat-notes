import asyncio
from typing import Any, Dict, List, Optional, Sequence

from c_types.Flow import ScBrowserScrollWebElementNode
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from .base import BaseNodeExecutor


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_action_type(action_type: Any) -> str:
    s = _norm_str(action_type).lower()
    if s in ("mousescroll", "mouse_scroll", "mousewheel", "wheel", "scroll"):
        return "mouseScroll"
    return s or "mouseScroll"


def _normalize_orientation(orientation: Any) -> str:
    s = _norm_str(orientation).lower()
    if s in ("h", "horizontal", "x"):
        return "horizontal"
    return "vertical" if s in ("v", "vertical", "y", "") else s


def _normalize_direction(direction: Any) -> str:
    s = _norm_str(direction).lower()
    if s in ("u", "up"):
        return "up"
    if s in ("d", "down"):
        return "down"
    if s in ("l", "left"):
        return "left"
    if s in ("r", "right"):
        return "right"
    return s


def _normalize_modifier_key(mod: str) -> str:
    m = _norm_str(mod).lower()
    if m in ("ctrl", "control"):
        return "Control"
    if m in ("shift",):
        return "Shift"
    if m in ("alt", "option"):
        return "Alt"
    if m in ("meta", "cmd", "command", "win", "windows", "super"):
        return "Meta"
    return ""


def _to_int(value: Any, default: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


def _to_str_list(value: Any) -> List[str]:
    if value is None:
        return []
    if isinstance(value, str):
        raw = [p.strip() for p in value.split(",")]
        return [p for p in raw if p]
    if isinstance(value, Sequence):
        out: List[str] = []
        for item in value:
            s = _norm_str(item)
            if s:
                out.append(s)
        return out
    return []


class ScBrowserScrollWebElementExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserScrollWebElement"

    async def execute(
        self,
        node: ScBrowserScrollWebElementNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            session_id = context.get_resource("browser_session_id")
            if not session_id:
                raise Exception(
                    "Browser session not found in context. Please ensure ScBrowserOpenWebPageNode is executed first."
                )

            selector_raw = (
                inputs.get("selector")
                if "selector" in inputs
                else context.resolve_value(getattr(node, "selector", None))
            )
            selector = _normalize_selector(selector_raw)
            if not selector:
                raise ValueError("selector is required")

            action_type_raw = (
                inputs.get("actionType")
                if "actionType" in inputs
                else context.resolve_value(getattr(node, "actionType", None))
            )
            action_type = _normalize_action_type(action_type_raw)
            if action_type != "mouseScroll":
                raise ValueError(f"Unsupported actionType: {action_type}")

            orientation_raw = (
                inputs.get("orientation")
                if "orientation" in inputs
                else context.resolve_value(getattr(node, "orientation", None))
            )
            orientation = _normalize_orientation(orientation_raw)

            direction_raw = (
                inputs.get("direction")
                if "direction" in inputs
                else context.resolve_value(getattr(node, "direction", None))
            )
            direction = _normalize_direction(direction_raw) or ("down" if orientation == "vertical" else "right")

            modifiers_raw = (
                inputs.get("modifiers")
                if "modifiers" in inputs
                else context.resolve_value(getattr(node, "modifiers", None))
            )
            modifiers_list = _to_str_list(modifiers_raw)
            modifiers = []
            for m in modifiers_list:
                nm = _normalize_modifier_key(m)
                if nm:
                    modifiers.append(nm)

            duration = _to_int(
                inputs.get("duration") if "duration" in inputs else context.resolve_value(getattr(node, "duration", None)),
                0,
            )
            duration = max(duration, 0)

            delay_after_action = _to_int(
                inputs.get("delayAfterAction")
                if "delayAfterAction" in inputs
                else context.resolve_value(getattr(node, "delayAfterAction", 0)),
                0,
            )
            delay_after_action = max(delay_after_action, 0)

            delta_x, delta_y = self._get_scroll_delta(orientation, direction)

            await self._run_local_script(
                "playwright_script.py",
                "scroll",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "delta_x": delta_x,
                    "delta_y": delta_y,
                    "duration_ms": duration,
                    "modifiers": modifiers,
                },
            )

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs={}, inputs=inputs)
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _get_scroll_delta(self, orientation: str, direction: str) -> tuple[int, int]:
        tick = 120
        if orientation == "horizontal":
            if direction == "left":
                return (-tick, 0)
            if direction == "right":
                return (tick, 0)
            raise ValueError("direction must be left/right when orientation is horizontal")
        if orientation == "vertical":
            if direction == "up":
                return (0, -tick)
            if direction == "down":
                return (0, tick)
            raise ValueError("direction must be up/down when orientation is vertical")
        raise ValueError(f"Unsupported orientation: {orientation}")

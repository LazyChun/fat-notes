import asyncio
from typing import Any, List

from c_types.Flow import ScBrowserClickWebElementNode
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from .base import BaseNodeExecutor


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_action(action: Any) -> str:
    s = _norm_str(action)
    sl = s.lower()
    if sl in ("doubleclick", "dblclick", "dbclick", "double_click"):
        return "doubleclick"
    if sl in ("press", "down", "mousedown", "mouse_down"):
        return "press"
    if sl in ("release", "up", "mouseup", "mouse_up"):
        return "release"
    return sl or "click"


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


class ScBrowserClickWebElementExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserClickWebElement"

    async def execute(
        self,
        node: ScBrowserClickWebElementNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        try:
            session_id = context.get_resource("browser_session_id")
            if not session_id:
                raise Exception(
                    "Browser session not found in context. Please ensure ScBrowserOpenWebPageNode is executed first."
                )

            selector = context.resolve_value(getattr(node, "selector", None))
            selector = _normalize_selector(selector)
            if not selector:
                raise ValueError("selector is required")

            action = _normalize_action(getattr(node, "action", None))
            modifiers_raw = getattr(node, "modifiers", None) or []
            modifiers = []
            for m in modifiers_raw:
                nm = _normalize_modifier_key(m)
                if nm:
                    modifiers.append(nm)

            duration = _to_int(getattr(node, "duration", None), 0)
            duration = max(duration, 0)

            click_count = _to_int(getattr(node, "clickCount", 1), 1)
            click_count = max(click_count, 1)

            interval = _to_int(getattr(node, "interval", 0), 0)
            interval = max(interval, 0)

            delay_after_action = _to_int(getattr(node, "delayAfterAction", 0), 0)
            delay_after_action = max(delay_after_action, 0)

            if action == "doubleclick" and click_count < 2:
                click_count = 2

            await self._run_local_script(
                "playwright_script.py",
                "click",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "action": action,
                    "modifiers": modifiers,
                    "duration_ms": duration,
                    "click_count": click_count,
                    "interval_ms": interval,
                },
            )

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs={})
        except Exception as e:
            return NodeExecutionResult(status=ExecutionStatus.FAILED, error=str(e))


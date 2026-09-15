import asyncio
from typing import Any, List

from c_types.Flow import ScBrowserDragWebElementNode
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from .base import BaseNodeExecutor


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_action(action: Any) -> str:
    s = _norm_str(action).lower() 
    return s or "drag"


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


class ScBrowserDragWebElementExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserDragWebElement"

    async def execute(
        self,
        node: ScBrowserDragWebElementNode,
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

            target_selector = context.resolve_value(getattr(node, "targetSelector", None))
            target_selector = _normalize_selector(target_selector)
            if not target_selector:
                raise ValueError("targetSelector is required")

            action = _normalize_action(getattr(node, "action", None))
            if action != "drag":
                raise ValueError(f"Unsupported action: {action}")

            modifiers_raw = getattr(node, "modifiers", None) or []
            modifiers: List[str] = []
            for m in modifiers_raw:
                nm = _normalize_modifier_key(m)
                if nm:
                    modifiers.append(nm)

            delay_after_action = _to_int(getattr(node, "delayAfterAction", 0), 0)
            delay_after_action = max(delay_after_action, 0)

            await self._run_local_script(
                "playwright_script.py",
                "drag_to",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "target_selector": target_selector,
                    "modifiers": modifiers,
                },
            )

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs={})
        except Exception as e:
            return NodeExecutionResult(status=ExecutionStatus.FAILED, error=str(e))

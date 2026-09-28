import asyncio
from typing import Optional, List, Any

from c_types.Flow import ScBrowserCheckWebElementNode
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from .base import BaseNodeExecutor
from locales import t as i18n_t


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_action(action: Any) -> str:
    return _norm_str(action).lower() or "check"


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


class ScBrowserCheckWebElementExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserCheckWebElement"

    async def execute(
        self,
        node: ScBrowserCheckWebElementNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        try:
            session_id = context.get_resource("browser_session_id")
            if not session_id:
                raise Exception(
                    i18n_t("errors.browser_session_not_found_in_context_please_ensu")
                )

            selector = context.resolve_value(getattr(node, "selector", None))
            selector = _normalize_selector(selector)
            if not selector:
                raise ValueError(i18n_t("errors.selector_is_required"))

            action = _normalize_action(getattr(node, "action", None))
            modifiers_raw = getattr(node, "modifiers", None) or []
            modifiers = []
            for m in modifiers_raw:
                nm = _normalize_modifier_key(m)
                if nm:
                    modifiers.append(nm)

            delay_after_action = int(getattr(node, "delayAfterAction", 0) or 0)
            delay_after_action = max(delay_after_action, 0)

            await self._run_local_script(
                "playwright_script.py",
                "check",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "action": action,
                    "modifiers": modifiers,
                },
            )

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs={})
        except Exception as e:
            return NodeExecutionResult(status=ExecutionStatus.FAILED, error=str(e))

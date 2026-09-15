import asyncio
from typing import Any, Dict

from c_types.Flow import ScBrowserRefreshWebPageNode
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from .base import BaseNodeExecutor


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _to_int(v: Any, default: int = 0) -> int:
    if v is None:
        return default
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return int(v)
    s = _norm_str(v)
    if not s:
        return default
    try:
        return int(float(s))
    except Exception:
        return default


def _matches(rule_type: str, pattern: str, url: str, title: str) -> bool:
    if pattern == "*":
        return True
    p = pattern.lower()
    u = (url or "").lower()
    t = (title or "").lower()

    if rule_type == "url":
        return p in u
    if rule_type == "title":
        return p in t
    if rule_type == "url_exact":
        return p == u
    if rule_type == "title_exact":
        return p == t
    if rule_type == "any_exact":
        return p == u or p == t
    return (p in u) or (p in t)


def _to_bool(v: Any) -> bool:
    if isinstance(v, bool):
        return v
    if v is None:
        return False
    if isinstance(v, (int, float)):
        return bool(v)
    s = _norm_str(v).lower()
    if not s:
        return False
    return s in ("1", "true", "yes", "y", "on")

class ScBrowserRefreshWebPageExecutor(BaseNodeExecutor):
    """Executor for ScBrowserRefreshWebPageNode"""
    
    @property
    def node_type(self) -> str:
        return "scBrowserRefreshWebPage"

    async def execute(
        self,
        node: ScBrowserRefreshWebPageNode,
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

            refresh_type_raw = (
                inputs.get("refreshType")
                if "refreshType" in inputs
                else context.resolve_value(getattr(node, "refreshType", None))
            )
            refresh_type = _norm_str(refresh_type_raw).lower() or "default"

            custom_type_raw = (
                inputs.get("customRefreshType")
                if "customRefreshType" in inputs
                else context.resolve_value(getattr(node, "customRefreshType", None))
            )
            custom_type = _norm_str(custom_type_raw).lower()

            match_type_raw = (
                inputs.get("matchType")
                if "matchType" in inputs
                else context.resolve_value(getattr(node, "matchType", None))
            )
            match_type = _norm_str(match_type_raw)

            match_value_raw = (
                inputs.get("matchValue")
                if "matchValue" in inputs
                else context.resolve_value(getattr(node, "matchValue", None))
            )
            match_value = _norm_str(match_value_raw)

            is_exact_match_raw = (
                inputs.get("isExactMatch")
                if "isExactMatch" in inputs
                else context.resolve_value(getattr(node, "isExactMatch", False))
            )
            is_exact_match = _to_bool(is_exact_match_raw)

            delay_after_action = _to_int(
                inputs.get("delayAfterAction")
                if "delayAfterAction" in inputs
                else context.resolve_value(getattr(node, "delayAfterAction", 0)),
                0,
            )
            delay_after_action = max(delay_after_action, 0)
            await self._run_local_script(
                "playwright_script.py",
                "refresh",
                kwargs={
                    "session_id": session_id,
                    "refresh_type": refresh_type,
                    "custom_refresh_type": custom_type,
                    "match_type": match_type,
                    "match_value": match_value,
                    "is_exact_match": is_exact_match,
                },
            )

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={},
                inputs=inputs,
            )

        except Exception as e:
            return self.handle_error(e, node, context, inputs)

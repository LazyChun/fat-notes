import asyncio
from typing import Any, Dict, Optional

from c_types.Flow import ScBrowserGetWebElementDataNode
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from .base import BaseNodeExecutor
from locales import t as i18n_t


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_data_type(data_type: Any) -> str:
    return _norm_str(data_type).lower() or "text"


def _to_int(value: Any, default: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


class ScBrowserGetWebElementDataExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserGetWebElementData"

    async def execute(
        self,
        node: ScBrowserGetWebElementDataNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            session_id = context.get_resource("browser_session_id")
            if not session_id:
                raise Exception(
                    i18n_t("errors.browser_session_not_found_in_context_please_ensu")
                )

            selector_raw = (
                inputs.get("selector")
                if "selector" in inputs
                else context.resolve_value(getattr(node, "selector", None))
            )
            selector = _normalize_selector(selector_raw)
            if not selector:
                raise ValueError(i18n_t("errors.selector_is_required"))

            data_type_raw = (
                inputs.get("dataType")
                if "dataType" in inputs
                else context.resolve_value(getattr(node, "dataType", None))
            )
            data_type = _normalize_data_type(data_type_raw)

            delay_after_action = _to_int(getattr(node, "delayAfterAction", 0), 0)
            delay_after_action = max(delay_after_action, 0)
            resp = await self._run_local_script(
                "playwright_script.py",
                "get_element_data",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "data_type": data_type,
                },
            )
            data: Any = None
            if isinstance(resp, dict):
                data = resp.get("data")

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={"data": data},
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

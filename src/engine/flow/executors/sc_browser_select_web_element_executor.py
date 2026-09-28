import asyncio
from typing import Any, Dict, List, Sequence

from c_types.Flow import ScBrowserSelectWebElementNode
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from .base import BaseNodeExecutor
from locales import t as i18n_t


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _normalize_selector(selector: Any) -> str:
    return _norm_str(selector)


def _normalize_select_type(select_type: Any) -> str:
    s = _norm_str(select_type)
    if not s:
        return "value"
    lowered = s.lower().replace("_", "").replace("-", "")
    if lowered == "value":
        return "value"
    if lowered in ("visibletext", "text", "label"):
        return "visibleText"
    if lowered == "index":
        return "index"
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


def _to_int_required(value: Any, field_name: str) -> int:
    if value is None:
        raise ValueError(i18n_t("errors.is_required", detail=field_name))
    if isinstance(value, bool):
        raise ValueError(i18n_t("errors.must_be_an_integer", detail=field_name))
    try:
        return int(value)
    except Exception:
        raise ValueError(i18n_t("errors.must_be_an_integer", detail=field_name))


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


class ScBrowserSelectWebElementExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserSelectWebElement"

    async def execute(
        self,
        node: ScBrowserSelectWebElementNode,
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

            select_type_raw = (
                inputs.get("selectType")
                if "selectType" in inputs
                else context.resolve_value(getattr(node, "selectType", None))
            )
            select_type = _normalize_select_type(select_type_raw)

            value_raw = (
                inputs.get("value")
                if "value" in inputs
                else context.resolve_value(getattr(node, "value", None))
            )

            modifiers_raw = (
                inputs.get("modifiers")
                if "modifiers" in inputs
                else context.resolve_value(getattr(node, "modifiers", None))
            )
            modifiers_list = _to_str_list(modifiers_raw)
            modifiers: List[str] = []
            for m in modifiers_list:
                nm = _normalize_modifier_key(m)
                if nm:
                    modifiers.append(nm)

            delay_after_action = _to_int(
                inputs.get("delayAfterAction")
                if "delayAfterAction" in inputs
                else context.resolve_value(getattr(node, "delayAfterAction", 0)),
                0,
            )
            delay_after_action = max(delay_after_action, 0)

            if select_type == "index":
                _to_int_required(value_raw, "value")

            await self._run_local_script(
                "playwright_script.py",
                "select",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "select_type": select_type,
                    "value": value_raw,
                    "modifiers": modifiers,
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

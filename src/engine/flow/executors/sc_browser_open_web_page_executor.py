import asyncio
import time
from typing import Any, Dict, Optional
from urllib.parse import urlparse

from c_types.Flow import ScBrowserOpenWebPageNode
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from .base import BaseNodeExecutor


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _to_int(value: Any, default: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


def _normalize_open_type(open_type: Any) -> str:
    s = _norm_str(open_type).lower()
    return s or "default"


def _normalize_wait_type(wait_type: Any) -> str:
    s = _norm_str(wait_type).lower()
    if s in ("loadcomplete", "load_complete", "load", "complete"):
        return "loadComplete"
    if s in ("domcomplete", "dom_complete", "dom", "interactive"):
        return "domComplete"
    if s in ("custom",):
        return "custom"
    return "loadComplete"


def _validate_url(url: str) -> None:
    u = _norm_str(url)
    if not u:
        raise ValueError("url is required")
    p = urlparse(u)
    if p.scheme.lower() not in ("http", "https"):
        raise ValueError("url must start with http:// or https://")


class ScBrowserOpenWebPageExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserOpenWebPage"

    def _build_clean_inputs(
        self,
        node: ScBrowserOpenWebPageNode,
        raw_inputs: Dict[str, Any],
    ) -> Dict[str, Any]:
        cleaned: Dict[str, Any] = {}
        in_params = getattr(node, "inParams", None) or []
        for p in in_params:
            param_id = getattr(p, "id", None)
            param_name = getattr(p, "name", None)
            key = _norm_str(param_name) or _norm_str(param_id)
            if not key:
                continue

            if param_id is not None and param_id in raw_inputs:
                cleaned[key] = raw_inputs[param_id]
                continue

            if key in raw_inputs:
                cleaned[key] = raw_inputs[key]

        return cleaned

    async def execute(
        self,
        node: ScBrowserOpenWebPageNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            raw_inputs = self.prepare_inputs(node, context)
            inputs = self._build_clean_inputs(node, raw_inputs)

            url_raw = (
                raw_inputs.get("url") if "url" in raw_inputs else context.resolve_value(getattr(node, "url", None))
            )
            url = _norm_str(url_raw)

            sorted_keys = sorted(inputs.keys(), key=len, reverse=True)
            for key in sorted_keys:
                val = inputs[key]
                if val is not None and isinstance(val, (str, int, float, bool)):
                    placeholder = f"${key}"
                    if placeholder in url:
                        url = url.replace(placeholder, str(val))

            _validate_url(url)

            open_type = _normalize_open_type(
                raw_inputs.get("openType")
                if "openType" in raw_inputs
                else context.resolve_value(getattr(node, "openType", None))
            )
            custom_open_type = _norm_str(
                raw_inputs.get("customOpenType")
                if "customOpenType" in raw_inputs
                else context.resolve_value(getattr(node, "customOpenType", None))
            )
            custom_browser = _norm_str(
                raw_inputs.get("customBrowser")
                if "customBrowser" in raw_inputs
                else context.resolve_value(getattr(node, "customBrowser", None))
            )
            if open_type == "custom" and custom_browser:
                custom_open_type = f"{custom_browser} {custom_open_type}".strip()

            wait_type = _normalize_wait_type(
                raw_inputs.get("waitType")
                if "waitType" in raw_inputs
                else context.resolve_value(getattr(node, "waitType", None))
            )
            wait_time_s = _to_int(
                raw_inputs.get("waitTime")
                if "waitTime" in raw_inputs
                else context.resolve_value(getattr(node, "waitTime", None)),
                0,
            )
            wait_time_s = max(wait_time_s, 0)

            nav_timeout_ms = _to_int(
                raw_inputs.get("navTimeoutMs")
                if "navTimeoutMs" in raw_inputs
                else context.resolve_value(getattr(node, "navTimeoutMs", None)),
                60000,
            )
            nav_timeout_ms = max(nav_timeout_ms, 0)

            delay_after_action = _to_int(
                raw_inputs.get("delayAfterAction")
                if "delayAfterAction" in raw_inputs
                else context.resolve_value(getattr(node, "delayAfterAction", 0)),
                0,
            )
            delay_after_action = max(delay_after_action, 0)

            session_id = context.get_resource("browser_session_id")
            if not session_id:
                session_id = context.session_id
                context.set_resource("browser_session_id", session_id)

            await self._run_local_script(
                "playwright_script.py",
                "ensure_page",
                kwargs={
                    "session_id": session_id,
                    "open_type": open_type,
                    "custom_open_type": custom_open_type,
                },
            )

            await self._run_local_script(
                "playwright_script.py",
                "goto",
                kwargs={
                    "session_id": session_id,
                    "url": url,
                    "wait_type": wait_type,
                    "nav_timeout_ms": nav_timeout_ms,
                },
            )

            if wait_type == "custom":
                if wait_time_s > 0:
                    await asyncio.sleep(wait_time_s)
            
            # Additional delay
            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            page_info = await self._run_local_script(
                "playwright_script.py",
                "page_info",
                kwargs={"session_id": session_id},
            )
            opened_url = ""
            web_page_title = ""
            if isinstance(page_info, dict):
                opened_url = _norm_str(page_info.get("url"))
                web_page_title = _norm_str(page_info.get("title"))
            outputs = {
                "url": opened_url or url,
                "web_page_title": web_page_title,
            }

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs=outputs, inputs=inputs)
        except Exception as e:
            return self.handle_error(e, node, context, inputs)


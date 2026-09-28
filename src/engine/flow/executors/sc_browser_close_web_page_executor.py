import asyncio
from typing import Any, Tuple

from c_types.Flow import ScBrowserCloseWebPageNode
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from .base import BaseNodeExecutor
from locales import t as i18n_t


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _parse_rule(rule: Any) -> Tuple[str, str]:
    s = _norm_str(rule)
    if not s:
        return ("", "")
    sl = s.lower()
    if sl in ("*", "all"):
        return ("any", "*")
    if sl.startswith("url:") or sl.startswith("url="):
        return ("url", s.split(":", 1)[1].strip() if ":" in s else s.split("=", 1)[1].strip())
    if sl.startswith("title:") or sl.startswith("title="):
        return ("title", s.split(":", 1)[1].strip() if ":" in s else s.split("=", 1)[1].strip())
    return ("any", s)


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


class ScBrowserCloseWebPageExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserCloseWebPage"

    async def execute(
        self,
        node: ScBrowserCloseWebPageNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        try:
            session_id = context.get_resource("browser_session_id")
            if not session_id:
                raise Exception(
                    i18n_t("errors.browser_session_not_found_in_context_please_ensu")
                )

            close_type_raw = context.resolve_value(getattr(node, "closeType", None))
            close_type = _norm_str(close_type_raw).lower() or "default"

            delay_after_action = int(getattr(node, "delayAfterAction", 0) or 0)
            delay_after_action = max(delay_after_action, 0)

            if close_type == "custom":
                custom_close_type = context.resolve_value(getattr(node, "customCloseType", None))
                match_value = context.resolve_value(getattr(node, "matchValue", None))
                # 兼容处理：isExactMatch 可能是 bool 也可能是字符串（如果来自前端表单）
                is_exact_match_raw = getattr(node, "isExactMatch", False)
                is_exact_match = str(is_exact_match_raw).lower() == "true" if isinstance(is_exact_match_raw, str) else bool(is_exact_match_raw)
                
                # Check if using new mode (values from TS definition)
                if custom_close_type in ("urlMatch", "titleMatch", "autoMatch", "all", "urlExactMatch", "titleExactMatch"):
                     rule_type = "any"
                     pattern = _norm_str(match_value)
                     
                     if custom_close_type == "urlMatch":
                         rule_type = "url_exact" if is_exact_match else "url"
                     elif custom_close_type == "titleMatch":
                         rule_type = "title_exact" if is_exact_match else "title"
                     elif custom_close_type == "autoMatch":
                         rule_type = "any_exact" if is_exact_match else "any"
                     elif custom_close_type == "urlExactMatch":
                         # 保留兼容性，尽管前端可能不再发这个值
                         rule_type = "url_exact"
                     elif custom_close_type == "titleExactMatch":
                         # 保留兼容性
                         rule_type = "title_exact"
                     elif custom_close_type == "all":
                         rule_type = "any"
                         pattern = "*"
                     
                     if custom_close_type != "all" and not pattern:
                         raise ValueError(i18n_t("errors.matchvalue_is_required"))

                     resp = await self._run_local_script(
                         "playwright_script.py",
                         "close_by_rule",
                         kwargs={
                             "session_id": session_id,
                             "rule_type": rule_type,
                             "pattern": pattern,
                         },
                     )
                     remaining = int(resp.get("remaining", 0) if isinstance(resp, dict) else 0)
                else:
                    # Backward compatibility for old single-string rules
                    custom_rule_raw = custom_close_type
                    rule_type, pattern = _parse_rule(custom_rule_raw)
                    if not rule_type or not pattern:
                        raise ValueError(i18n_t("errors.customclosetype_is_required_when_closetype_is_cu"))
                    resp = await self._run_local_script(
                        "playwright_script.py",
                        "close_by_rule",
                        kwargs={
                            "session_id": session_id,
                            "rule_type": rule_type,
                            "pattern": pattern,
                        },
                    )
                    remaining = int(resp.get("remaining", 0) if isinstance(resp, dict) else 0)
            else:
                resp = await self._run_local_script(
                    "playwright_script.py",
                    "close_current",
                    kwargs={"session_id": session_id},
                )
                remaining = int(resp.get("remaining", 0) if isinstance(resp, dict) else 0)

            if remaining <= 0:
                await self._run_local_script(
                    "playwright_script.py",
                    "close_all",
                    kwargs={"session_id": session_id},
                )
                context.remove_resource("browser_session_id")

            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs={})
        except Exception as e:
            return NodeExecutionResult(status=ExecutionStatus.FAILED, error=str(e))

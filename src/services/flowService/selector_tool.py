from typing import Any, Dict, List, Optional

from services.localPkgsService.localPkgsService import resident_process
from locales import t as i18n_t


def _run_local_script(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
) -> Any:
    resp = resident_process.execute_sync(script, func, args=args or [], kwargs=kwargs or {})
    if isinstance(resp, dict) and resp.get("status") == "success":
        return resp.get("result")
    if isinstance(resp, dict) and resp.get("error"):
        raise RuntimeError(str(resp.get("error")))
    raise RuntimeError(i18n_t("errors.local_script_execution_failed"))


def run_selector_tool(url: str = "") -> Optional[str]:
    res = _run_local_script("playwright_script.py", "run_selector_tool", kwargs={"url": url})
    return res if isinstance(res, str) and res else None

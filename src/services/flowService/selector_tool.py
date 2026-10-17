from typing import Any, Dict, List, Optional

from services.pyBackendBridgeService import execute_script_sync


def _run_local_script(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
) -> Any:
    return execute_script_sync(script, func, args=args, kwargs=kwargs)


def run_selector_tool(url: str = "") -> Optional[str]:
    res = _run_local_script("playwright_script.py", "run_selector_tool", kwargs={"url": url})
    return res if isinstance(res, str) and res else None

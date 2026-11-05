import asyncio
import json
import re
from typing import Any, Dict, Optional, TYPE_CHECKING, Callable, List, Tuple

import requests
from requests import Response

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from ..context.scope import Scope
from locales import t as i18n_t
from utils.apiSecurity import prepare_local_api_request

if TYPE_CHECKING:
    from c_types.Flow import HttpNode, OutParam


_DOLLAR_VAR_PATTERN = re.compile(r"\$([A-Za-z_][A-Za-z0-9_]*)")


def _replace_dollar_vars(text: str, vars_by_name: Dict[str, Any]) -> str:
    if not text or "$" not in text or not vars_by_name:
        return text

    def _repl(match: re.Match) -> str:
        key = match.group(1)
        if key not in vars_by_name:
            return match.group(0)
        val = vars_by_name.get(key)
        return "" if val is None else str(val)

    return _DOLLAR_VAR_PATTERN.sub(_repl, text)


def _get_attr(obj: Any, key: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _normalize_method(method: Any) -> str:
    m = str(method or "get").strip()
    return (m or "get").upper()


def _normalize_body_type(body_type: Any) -> str:
    t = str(body_type or "none").strip().lower()
    return t or "none"


def _safe_int(value: Any, default: int) -> int:
    try:
        if value is None:
            return default
        return int(value)
    except Exception:
        return default


def _is_http_url(url: str) -> bool:
    u = (url or "").strip().lower()
    return u.startswith("http://") or u.startswith("https://")


def _build_kv_dict(
    items: Any,
    render: Callable[[Any], Any],
) -> Dict[str, str]:
    if not items:
        return {}
    result: Dict[str, str] = {}
    for item in items or []:
        name = _get_attr(item, "name", None)
        if not name or not str(name).strip():
            continue
        raw_val = _get_attr(item, "value", None)
        rendered = render(raw_val)
        if rendered is None:
            rendered_str = ""
        elif isinstance(rendered, (dict, list)):
            rendered_str = json.dumps(rendered, ensure_ascii=False)
        else:
            rendered_str = str(rendered)
        result[str(name)] = rendered_str
    return result


def _apply_auth(
    node: Any,
    query: Dict[str, str],
    headers: Dict[str, str],
    render: Callable[[Any], Any],
) -> None:
    enable_auth = bool(_get_attr(node, "enableAuth", False))
    if not enable_auth:
        return

    auth_type = str(_get_attr(node, "authType", "") or "").strip()
    if auth_type == "bearerToken":
        token_value = render(_get_attr(node, "tokenValue", None))
        token_str = "" if token_value is None else str(token_value)
        if token_str:
            headers.setdefault("Authorization", f"Bearer {token_str}")
        return

    if auth_type == "custom":
        add_to = str(_get_attr(node, "authAddTo", "header") or "header").strip().lower()
        k = render(_get_attr(node, "customAuthKey", None))
        v = render(_get_attr(node, "customAuthValue", None))
        k_str = "" if k is None else str(k)
        v_str = "" if v is None else str(v)
        if not k_str:
            return
        if add_to == "query":
            query[k_str] = v_str
        else:
            headers[k_str] = v_str


def _should_retry_status(status_code: int) -> bool:
    return status_code >= 500


def _compute_backoff_s(attempt_index: int) -> float:
    return min(0.2 * (2 ** max(attempt_index, 0)), 2.0)


def _extract_child_value(parent_value: Any, field_key: Optional[str]) -> Any:
    if parent_value is None:
        return None
    fk = (field_key or "").strip()
    if not fk:
        return None
    if isinstance(parent_value, dict):
        return parent_value.get(fk)
    if isinstance(parent_value, list) and fk.isdigit():
        idx = int(fk)
        return parent_value[idx] if 0 <= idx < len(parent_value) else None
    if hasattr(parent_value, fk):
        return getattr(parent_value, fk)
    return None


def _group_out_params(out_params: List["OutParam"]) -> Tuple[List["OutParam"], Dict[str, List["OutParam"]]]:
    roots: List["OutParam"] = []
    children: Dict[str, List["OutParam"]] = {}
    for p in out_params or []:
        pid = _get_attr(p, "parentId", None)
        if pid:
            children.setdefault(str(pid), []).append(p)
        else:
            roots.append(p)
    return roots, children


class HttpExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "http"

    async def execute(self, node: "HttpNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        log_inputs: Dict[str, Any] = {}
        render_func: Callable[[Any], Any] = lambda v: context.resolve_value(v) if isinstance(v, str) else v

        try:
            inputs = self.prepare_inputs(node, context)

            inputs_by_name: Dict[str, Any] = {}
            in_params = _get_attr(node, "inParams", None) or []
            for p in in_params:
                p_id = _get_attr(p, "id", None)
                p_name = _get_attr(p, "name", None)
                if p_id is None or not p_name:
                    continue
                if p_id in inputs:
                    inputs_by_name[str(p_name)] = inputs[p_id]

            log_inputs = dict(inputs_by_name) if inputs_by_name else dict(inputs)

            def render(value: Any) -> Any:
                if value is None:
                    return None
                if not isinstance(value, str):
                    return value
                replaced = _replace_dollar_vars(value, inputs_by_name)
                return context.resolve_value(replaced)
            render_func = render

            method = _normalize_method(_get_attr(node, "reqType", "get"))
            url_val = render(_get_attr(node, "reqUrl", None) or "")
            url = "" if url_val is None else str(url_val)
            if not _is_http_url(url):
                raise ValueError(i18n_t("errors.invalid_requrl", detail=url))

            query = _build_kv_dict(_get_attr(node, "reqParams", None), render)
            headers = _build_kv_dict(_get_attr(node, "reqHeader", None), render)

            body_type = _normalize_body_type(_get_attr(node, "reqBodyType", "none"))
            body_content = render(_get_attr(node, "reqBodyContent", None))
            timeout_s = _safe_int(_get_attr(node, "reqTimeLimit", 60), 60)
            retry_count = _safe_int(_get_attr(node, "retryCount", 3), 0)
            retry_count = max(retry_count, 0)

            _apply_auth(node, query, headers, render)

            resp = await self._request_with_retry(
                method=method,
                url=url,
                query=query,
                headers=headers,
                body_type=body_type,
                body_content=body_content,
                timeout_s=timeout_s,
                retry_count=retry_count,
            )

            result_obj = self._build_response_result(resp)
            outputs = self._build_http_outputs(node, context, result_obj, render)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            if bool(_get_attr(node, "enableErrorIgnore", False)) and _get_attr(node, "errorOutJson", None):
                fallback_raw = _get_attr(node, "errorOutJson", "") or ""
                try:
                    fallback_obj = json.loads(str(fallback_raw))
                except Exception:
                    fallback_obj = {"error": str(fallback_raw)}

                try:
                    outputs = self._build_http_outputs(node, context, fallback_obj, render_func)
                except Exception:
                    outputs = fallback_obj if isinstance(fallback_obj, dict) else {"data": fallback_obj}

                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=outputs if isinstance(outputs, dict) else {"data": outputs},
                    inputs=log_inputs,
                    error=e,
                )

            return self.handle_error(e, node, context, log_inputs)

    async def _request_with_retry(
        self,
        method: str,
        url: str,
        query: Dict[str, str],
        headers: Dict[str, str],
        body_type: str,
        body_content: Any,
        timeout_s: int,
        retry_count: int,
    ) -> Response:
        total_attempts = retry_count + 1
        last_exc: Optional[Exception] = None

        for attempt in range(total_attempts):
            try:
                resp = await self._send_request(
                    method=method,
                    url=url,
                    query=query,
                    headers=headers,
                    body_type=body_type,
                    body_content=body_content,
                    timeout_s=timeout_s,
                )

                if attempt < total_attempts - 1 and _should_retry_status(int(resp.status_code or 0)):
                    await asyncio.sleep(_compute_backoff_s(attempt))
                    continue

                return resp
            except requests.RequestException as e:
                last_exc = e
                if attempt < total_attempts - 1:
                    await asyncio.sleep(_compute_backoff_s(attempt))
                    continue
                raise

        if last_exc:
            raise last_exc
        raise RuntimeError(i18n_t("errors.http_request_failed_without_exception"))

    async def _send_request(
        self,
        method: str,
        url: str,
        query: Dict[str, str],
        headers: Dict[str, str],
        body_type: str,
        body_content: Any,
        timeout_s: int,
    ) -> Response:
        loop = asyncio.get_running_loop()

        def _do_request() -> Response:
            request_headers = dict(headers or {})
            bypass_proxy = prepare_local_api_request(url, request_headers)
            kwargs: Dict[str, Any] = {
                "method": method,
                "url": url,
                "params": query or None,
                "headers": request_headers,
                "timeout": timeout_s,
            }

            bt = body_type
            if bt == "json":
                if body_content is None or body_content == "":
                    kwargs["json"] = None
                elif isinstance(body_content, (dict, list)):
                    kwargs["json"] = body_content
                else:
                    kwargs["json"] = json.loads(str(body_content))
            elif bt == "rawtext":
                kwargs["data"] = "" if body_content is None else str(body_content)
            elif bt == "none":
                pass
            else:
                kwargs["data"] = "" if body_content is None else str(body_content)

            session = requests.Session()
            session.trust_env = not bypass_proxy
            return session.request(**kwargs)

        return await loop.run_in_executor(None, _do_request)

    @staticmethod
    def _build_response_result(resp: Response) -> Dict[str, Any]:
        text = ""
        try:
            text = resp.text
        except Exception:
            text = ""

        data: Any
        try:
            data = resp.json()
        except Exception:
            data = text

        try:
            headers = dict(resp.headers)
        except Exception:
            headers = {}

        try:
            final_url = str(getattr(resp, "url", "") or "")
        except Exception:
            final_url = ""

        return {
            "statusCode": int(getattr(resp, "status_code", 0) or 0),
            "headers": headers,
            "data": data,
            "text": text,
            "url": final_url,
        }

    def _build_http_outputs(
        self,
        node: Any,
        context: ExecutionContext,
        result_obj: Any,
        render: Callable[[Any], Any],
    ) -> Dict[str, Any]:
        out_params = _get_attr(node, "outParams", None) or []
        if not out_params:
            return result_obj if isinstance(result_obj, dict) else {"data": result_obj}

        node_id = str(_get_attr(node, "id", "") or "")

        outputs: Dict[str, Any] = {}
        roots, children_map = _group_out_params(out_params)

        def _out_key(param: Any) -> Optional[str]:
            name = _get_attr(param, "name", None)
            if name is not None and str(name).strip():
                return str(name).strip()
            field_key = _get_attr(param, "fieldKey", None)
            if field_key is not None and str(field_key).strip():
                return str(field_key).strip()
            pid = _get_attr(param, "id", None)
            if pid is None or not str(pid).strip():
                return None
            return str(pid).strip()

        def _set_flow_var(key: Any, value: Any) -> None:
            if not node_id:
                return
            if key is None:
                return
            k = str(key).strip()
            if not k:
                return
            context.set_variable(f"{node_id}.{k}", value, Scope.FLOW)

        def _resolve_param_value(param: Any, parent_value: Any) -> Any:
            var_ref = _get_attr(param, "varRef", None)
            if var_ref is not None:
                return context.resolve_var_ref(var_ref)

            raw_value = _get_attr(param, "value", None)
            if raw_value is not None and str(raw_value) != "$[varRef]&":
                return render(raw_value)

            return _extract_child_value(parent_value, _get_attr(param, "fieldKey", None))

        def _walk(parent_param: Any, parent_value: Any) -> None:
            for child in children_map.get(str(_get_attr(parent_param, "id", "")), []) or []:
                child_id = _get_attr(child, "id", None)
                if not child_id:
                    continue
                val = _resolve_param_value(child, parent_value)
                k = _out_key(child)
                _set_flow_var(child_id, val)
                if k:
                    _set_flow_var(k, val)
                _walk(child, val)

        for root in roots:
            root_id = _get_attr(root, "id", None)
            if not root_id:
                continue
            root_key = _out_key(root)
            if not root_key:
                continue

            var_ref = _get_attr(root, "varRef", None)
            if var_ref is not None:
                root_value = context.resolve_var_ref(var_ref)
            else:
                raw_value = _get_attr(root, "value", None)
                if raw_value is not None and str(raw_value) != "$[varRef]&":
                    root_value = render(raw_value)
                else:
                    if isinstance(result_obj, dict):
                        if str(root_id) in result_obj:
                            root_value = result_obj.get(str(root_id))
                        else:
                            root_name = _get_attr(root, "name", None)
                            root_field_key = _get_attr(root, "fieldKey", None)
                            if root_name and str(root_name) in result_obj:
                                root_value = result_obj.get(str(root_name))
                            elif root_field_key and str(root_field_key) in result_obj:
                                root_value = result_obj.get(str(root_field_key))
                            else:
                                root_value = result_obj
                    else:
                        root_value = result_obj

            outputs[root_key] = root_value
            _set_flow_var(root_id, root_value)
            _set_flow_var(root_key, root_value)
            _walk(root, root_value)

        return outputs

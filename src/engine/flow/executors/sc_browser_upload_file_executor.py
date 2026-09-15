import asyncio
import os
import tempfile
import urllib.parse
from typing import Any, Dict, Optional, Tuple, TYPE_CHECKING

import requests

from c_types.Flow import ScBrowserUploadFileNode
from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import NodeExecutionResult, ExecutionStatus

if TYPE_CHECKING:
    from requests import Response


def _norm_str(v: Any) -> str:
    if v is None:
        return ""
    try:
        s = str(v)
    except Exception:
        return ""
    return s.strip()


def _to_int(value: Any, default: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


def _is_http_url(url: str) -> bool:
    u = _norm_str(url).lower()
    return u.startswith("http://") or u.startswith("https://")


class ScBrowserUploadFileExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserUploadFile"

    async def execute(
        self,
        node: ScBrowserUploadFileNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        tmp_path: Optional[str] = None
        try:
            inputs = self.prepare_inputs(node, context)

            upload_type_raw = (
                inputs.get("uploadType")
                if "uploadType" in inputs
                else context.resolve_value(getattr(node, "uploadType", None))
            )
            upload_type = _norm_str(upload_type_raw).lower() or "trigger"

            if upload_type == "trigger":
                selector_raw = (
                    inputs.get("triggerSelector")
                    if "triggerSelector" in inputs
                    else context.resolve_value(getattr(node, "triggerSelector", None))
                )
                selector = _norm_str(selector_raw)
                if not selector:
                    raise ValueError("triggerSelector is required when uploadType=trigger")

                file_path_raw = (
                    inputs.get("uploadPath")
                    if "uploadPath" in inputs
                    else context.resolve_value(getattr(node, "uploadPath", None))
                )
                file_path = _norm_str(file_path_raw)
                if not file_path:
                    raise ValueError("uploadPath(local file path) is required when uploadType=trigger")
                if not os.path.exists(file_path):
                    raise FileNotFoundError(f"File not found: {file_path}")

                await self._upload_by_trigger(selector, file_path, node, context)

                raw_outputs: Dict[str, Any] = {
                    "ok": True,
                    "uploadType": "trigger",
                    "filePath": file_path,
                    "fileName": os.path.basename(file_path),
                    "statusCode": None,
                    "respText": None,
                }
            elif upload_type == "url":
                method_raw = (
                    inputs.get("requestType")
                    if "requestType" in inputs
                    else context.resolve_value(getattr(node, "requestType", None))
                )
                method = _norm_str(method_raw).upper() or "POST"
                if method not in ("POST", "PUT"):
                    raise ValueError(f"Unsupported requestType: {method}")

                upload_url_raw = (
                    inputs.get("uploadPath")
                    if "uploadPath" in inputs
                    else context.resolve_value(getattr(node, "uploadPath", None))
                )
                upload_url = _norm_str(upload_url_raw)
                if not _is_http_url(upload_url):
                    raise ValueError(f"Invalid uploadPath(url): {upload_url}")

                file_url_raw = (
                    inputs.get("fileUrl")
                    if "fileUrl" in inputs
                    else context.resolve_value(getattr(node, "fileUrl", None))
                )
                file_url = _norm_str(file_url_raw)
                if not file_url:
                    raise ValueError("fileUrl is required when uploadType=url")

                local_file_path, tmp_path = await self._ensure_local_file(file_url, node)
                if not os.path.exists(local_file_path):
                    raise FileNotFoundError(f"File not found: {local_file_path}")

                params_raw = (
                    inputs.get("uploadParams")
                    if "uploadParams" in inputs
                    else getattr(node, "uploadParams", None)
                )
                form_data = self._resolve_upload_params(params_raw, context)

                timeout_s = self._get_timeout_s(node)
                resp = await asyncio.to_thread(
                    self._upload_by_url_sync,
                    method,
                    upload_url,
                    local_file_path,
                    form_data,
                    timeout_s,
                )

                raw_outputs = {
                    "ok": bool(getattr(resp, "ok", False)),
                    "uploadType": "url",
                    "filePath": local_file_path,
                    "fileName": os.path.basename(local_file_path),
                    "statusCode": int(getattr(resp, "status_code", 0) or 0),
                    "respText": getattr(resp, "text", ""),
                }
            else:
                raise ValueError(f"Unsupported uploadType: {upload_type}")

            delay_after_action = _to_int(getattr(node, "delayAfterAction", 0), 0)
            delay_after_action = max(delay_after_action, 0)
            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            outputs = self.build_outputs(node, raw_outputs)
            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs=outputs, inputs=inputs)
        except Exception as e:
            return self.handle_error(e, node, context, inputs)
        finally:
            if tmp_path:
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

    def _get_timeout_s(self, node: Any) -> int:
        error_handling = getattr(node, "errorHandling", None)
        t = getattr(error_handling, "timeLimit", None) if error_handling is not None else None
        timeout_s = _to_int(t, 60)
        return max(timeout_s, 1)

    def _resolve_upload_params(self, raw: Any, context: ExecutionContext) -> Dict[str, str]:
        if raw is None:
            return {}
        if not isinstance(raw, dict):
            try:
                raw = dict(raw)
            except Exception:
                return {}

        out: Dict[str, str] = {}
        for k, v in raw.items():
            key = _norm_str(k)
            if not key:
                continue
            if isinstance(v, str):
                rv = context.resolve_value(v)
                out[key] = "" if rv is None else _norm_str(rv)
            else:
                out[key] = "" if v is None else _norm_str(v)
        return out

    async def _ensure_local_file(self, file_url_or_path: str, node: Any) -> Tuple[str, Optional[str]]:
        p = _norm_str(file_url_or_path)
        if not p:
            return "", None
        if not _is_http_url(p):
            return p, None

        timeout_s = self._get_timeout_s(node)
        return await asyncio.to_thread(self._download_to_temp_sync, p, timeout_s)

    def _download_to_temp_sync(self, url: str, timeout_s: int) -> Tuple[str, str]:
        parsed = urllib.parse.urlparse(url)
        suffix = os.path.splitext(parsed.path or "")[1]
        fd, tmp_path = tempfile.mkstemp(suffix=suffix or ".bin")
        os.close(fd)

        timeout: Tuple[int, int] = (10, max(1, int(timeout_s)))
        try:
            with requests.get(url, stream=True, timeout=timeout) as resp:
                resp.raise_for_status()
                with open(tmp_path, "wb") as f:
                    for chunk in resp.iter_content(chunk_size=1024 * 256):
                        if chunk:
                            f.write(chunk)
            return tmp_path, tmp_path
        except Exception:
            try:
                os.remove(tmp_path)
            except Exception:
                pass
            raise

    def _upload_by_url_sync(
        self,
        method: str,
        upload_url: str,
        file_path: str,
        form_data: Dict[str, str],
        timeout_s: int,
    ) -> "Response":
        timeout: Tuple[int, int] = (10, max(1, int(timeout_s)))
        with open(file_path, "rb") as f:
            files = {"file": (os.path.basename(file_path), f)}
            if method == "PUT":
                return requests.put(upload_url, data=form_data, files=files, timeout=timeout)
            return requests.post(upload_url, data=form_data, files=files, timeout=timeout)

    async def _upload_by_trigger(
        self,
        selector: str,
        local_file: str,
        node: Any,
        context: ExecutionContext,
    ) -> None:
        session_id = context.get_resource("browser_session_id")
        if not session_id:
            raise RuntimeError("browser session not found. Please execute scBrowserOpenWebPage first.")

        try:
            await self._run_local_script(
                "playwright_script.py",
                "upload_file",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "local_file": local_file,
                },
            )
        except Exception as e:
            raise RuntimeError(f"Failed to upload file (ensure selector targets an input[type=file]): {e}")


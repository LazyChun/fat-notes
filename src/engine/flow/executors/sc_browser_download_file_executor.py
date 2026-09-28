import asyncio
import os
import re
import time
import urllib.parse
from typing import Any, Dict, Optional, TYPE_CHECKING, Tuple

import requests

from c_types.Flow import ScBrowserDownloadFileNode
from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import NodeExecutionResult, ExecutionStatus
from locales import t as i18n_t

if TYPE_CHECKING:
    from requests import Response


_INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\\\|?*\\x00-\\x1F]')


def _norm_str(v: Any) -> str:
    if v is None:
        return ""
    try:
        s = str(v)
    except Exception:
        return ""
    return s.strip()


def _sanitize_filename(name: str) -> str:
    s = _norm_str(name)
    if not s:
        return ""
    s = _INVALID_FILENAME_CHARS.sub("_", s)
    s = s.rstrip(". ")
    s = s.lstrip(" ")
    if not s:
        return ""
    if len(s) > 240:
        root, ext = os.path.splitext(s)
        root = root[: max(1, 240 - len(ext))]
        s = f"{root}{ext}"
    return s


def _filename_from_content_disposition(value: str) -> str:
    v = _norm_str(value)
    if not v:
        return ""

    lower = v.lower()
    idx = lower.find("filename*=")
    if idx >= 0:
        part = v[idx + len("filename*=") :].strip()
        if ";" in part:
            part = part.split(";", 1)[0].strip()
        part = part.strip().strip('"').strip("'")
        if "''" in part:
            _, encoded = part.split("''", 1)
            try:
                return urllib.parse.unquote(encoded)
            except Exception:
                return encoded
        return part

    m = re.search(r'filename\\s*=\\s*"([^"]+)"', v, flags=re.IGNORECASE)
    if m:
        return m.group(1)
    m2 = re.search(r"filename\\s*=\\s*([^;]+)", v, flags=re.IGNORECASE)
    if m2:
        return m2.group(1).strip().strip('"').strip("'")
    return ""


def _filename_from_url(url: str) -> str:
    u = _norm_str(url)
    if not u:
        return ""
    try:
        parsed = urllib.parse.urlparse(u)
        name = os.path.basename(parsed.path or "")
        return urllib.parse.unquote(name)
    except Exception:
        return ""


def _is_http_url(url: str) -> bool:
    u = _norm_str(url).lower()
    return u.startswith("http://") or u.startswith("https://")


def _to_int(value: Any, default: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


class ScBrowserDownloadFileExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scBrowserDownloadFile"

    async def execute(
        self,
        node: ScBrowserDownloadFileNode,
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            download_type_raw = context.resolve_value(getattr(node, "downloadType", None))
            download_type = _norm_str(download_type_raw).lower() or "trigger"

            download_path_raw = context.resolve_value(getattr(node, "downloadPath", None))
            download_path = _norm_str(download_path_raw)
            if not download_path:
                raise ValueError(i18n_t("errors.downloadpath_is_required"))
            os.makedirs(download_path, exist_ok=True)

            file_name_raw = context.resolve_value(getattr(node, "fileName", None))
            file_name = _sanitize_filename(_norm_str(file_name_raw))
            if not file_name:
                file_name = None

            if download_type == "url":
                file_url_raw = context.resolve_value(getattr(node, "fileUrl", None))
                file_url = _norm_str(file_url_raw)
                if not file_url:
                    raise ValueError(i18n_t("errors.fileurl_is_required_when_downloadtype_url"))
                if not _is_http_url(file_url):
                    raise ValueError(i18n_t("errors.invalid_fileurl", detail=file_url))

                timeout_s = self._get_timeout_s(node)
                final_path = await self._download_by_url(file_url, download_path, file_name, timeout_s)
            elif download_type == "trigger":
                selector_raw = context.resolve_value(getattr(node, "triggerSelector", None))
                selector = _norm_str(selector_raw)
                if not selector:
                    raise ValueError(i18n_t("errors.triggerselector_is_required_when_downloadtype_tr"))

                final_path = await self._download_by_trigger(selector, download_path, file_name, node, context)
            else:
                raise ValueError(i18n_t("errors.unsupported_downloadtype", detail=download_type))

            delay_after_action = _to_int(getattr(node, "delayAfterAction", 0), 0)
            delay_after_action = max(delay_after_action, 0)
            if delay_after_action > 0:
                await asyncio.sleep(delay_after_action / 1000.0)

            raw_outputs = {
                "filePath": final_path,
                "fileName": os.path.basename(final_path) if final_path else "",
                "downloadPath": download_path,
            }
            outputs = self.build_outputs(node, raw_outputs)
            return NodeExecutionResult(status=ExecutionStatus.SUCCESS, outputs=outputs, inputs=inputs)
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _get_timeout_s(self, node: Any) -> int:
        error_handling = getattr(node, "errorHandling", None)
        t = getattr(error_handling, "timeLimit", None) if error_handling is not None else None
        timeout_s = _to_int(t, 60)
        return max(timeout_s, 1)

    async def _download_by_url(
        self,
        file_url: str,
        download_path: str,
        file_name: Optional[str],
        timeout_s: int,
    ) -> str:
        return await asyncio.to_thread(
            self._download_by_url_sync,
            file_url,
            download_path,
            file_name,
            timeout_s,
        )

    def _download_by_url_sync(
        self,
        file_url: str,
        download_path: str,
        file_name: Optional[str],
        timeout_s: int,
    ) -> str:
        timeout: Tuple[int, int] = (10, max(1, int(timeout_s)))
        with requests.get(file_url, stream=True, timeout=timeout) as resp:
            resp.raise_for_status()

            final_name = file_name
            if not final_name:
                cd = resp.headers.get("Content-Disposition", "") if hasattr(resp, "headers") else ""
                final_name = _sanitize_filename(_filename_from_content_disposition(cd))
            if not final_name:
                final_name = _sanitize_filename(_filename_from_url(file_url))
            if not final_name:
                final_name = "download.bin"

            final_path = os.path.join(download_path, final_name)
            tmp_path = f"{final_path}.part_{int(time.time() * 1000)}"

            with open(tmp_path, "wb") as f:
                for chunk in resp.iter_content(chunk_size=64 * 1024):
                    if not chunk:
                        continue
                    f.write(chunk)

            os.replace(tmp_path, final_path)
            return final_path

    async def _download_by_trigger(
        self,
        selector: str,
        download_path: str,
        file_name: Optional[str],
        node: Any,
        context: ExecutionContext,
    ) -> str:
        session_id = context.get_resource("browser_session_id")
        if not session_id:
            raise RuntimeError(i18n_t("errors.browser_session_not_found_please_execute_scbrows"))

        before = self._snapshot_dir(download_path)
        try:
            await self._run_local_script(
                "playwright_script.py",
                "click",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "action": "click",
                    "click_count": 1,
                    "interval_ms": 0,
                    "duration_ms": 0,
                    "modifiers": [],
                    "force": False,
                },
            )
        except Exception:
            await self._run_local_script(
                "playwright_script.py",
                "click",
                kwargs={
                    "session_id": session_id,
                    "selector": selector,
                    "action": "click",
                    "click_count": 1,
                    "interval_ms": 0,
                    "duration_ms": 0,
                    "modifiers": [],
                    "force": True,
                },
            )

        timeout_s = self._get_timeout_s(node)
        detected_path = await self._wait_new_file(download_path, before, file_name, timeout_s)
        if file_name is None:
            return detected_path

        detected_name = os.path.basename(detected_path)
        expected_name = _sanitize_filename(file_name)
        if not expected_name or detected_name == expected_name:
            return detected_path

        expected_path = os.path.join(download_path, expected_name)
        try:
            os.replace(detected_path, expected_path)
            return expected_path
        except Exception:
            return detected_path

    def _snapshot_dir(self, folder: str) -> Dict[str, Tuple[float, int]]:
        snap: Dict[str, Tuple[float, int]] = {}
        try:
            names = os.listdir(folder)
        except Exception:
            return snap
        for name in names:
            full = os.path.join(folder, name)
            if not os.path.isfile(full):
                continue
            try:
                snap[name] = (os.path.getmtime(full), os.path.getsize(full))
            except Exception:
                continue
        return snap

    async def _wait_new_file(
        self,
        folder: str,
        before: Dict[str, Tuple[float, int]],
        expected_name: Optional[str],
        timeout_s: int,
    ) -> str:
        expected = _sanitize_filename(_norm_str(expected_name)) if expected_name else ""
        start = time.time()
        while True:
            candidate = self._pick_candidate(folder, before, expected)
            if candidate:
                if await self._wait_stable(candidate, max_wait_s=timeout_s, start_time=start):
                    return candidate

            if time.time() - start > timeout_s:
                raise TimeoutError("download timeout")

            await asyncio.sleep(0.2)

    def _pick_candidate(
        self,
        folder: str,
        before: Dict[str, Tuple[float, int]],
        expected: str,
    ) -> str:
        try:
            names = os.listdir(folder)
        except Exception:
            return ""

        candidates: Dict[str, float] = {}
        for name in names:
            full = os.path.join(folder, name)
            if not os.path.isfile(full):
                continue
            if self._is_temp_download_name(name):
                continue
            try:
                candidates[name] = os.path.getmtime(full)
            except Exception:
                continue

        if expected:
            if expected in candidates and expected not in before:
                return os.path.join(folder, expected)
            if expected in candidates and expected in before:
                before_mtime = before[expected][0]
                if candidates[expected] > before_mtime:
                    return os.path.join(folder, expected)

        new_files = [n for n in candidates.keys() if n not in before]
        if new_files:
            newest = max(new_files, key=lambda n: candidates.get(n, 0))
            return os.path.join(folder, newest)
        return ""

    def _is_temp_download_name(self, name: str) -> bool:
        n = _norm_str(name).lower()
        return n.endswith(".crdownload") or n.endswith(".part") or n.endswith(".tmp")

    async def _wait_stable(self, path: str, max_wait_s: int, start_time: float) -> bool:
        last: Optional[Tuple[int, float]] = None
        stable_count = 0
        while True:
            try:
                cur = (os.path.getsize(path), os.path.getmtime(path))
            except Exception:
                return False
            if last is not None and cur == last:
                stable_count += 1
            else:
                stable_count = 0
            last = cur
            if stable_count >= 2:
                return True
            if time.time() - start_time > max_wait_s:
                return False
            await asyncio.sleep(0.2)

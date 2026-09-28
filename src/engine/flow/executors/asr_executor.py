import asyncio
import time
from typing import Any, Dict, TYPE_CHECKING

from .text_executor import TextExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from c_types import Ai
from services.asrService.asrService import recognize
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Node


class ASRExecutor(TextExecutor):
    @property
    def node_type(self) -> str:
        return "asr"

    def validate(self, node: "Node") -> ValidationResult:
        errors = []

        raw_delay = getattr(node, "delayAfterAction", 0)
        try:
            delay_ms = int(raw_delay or 0)
            if delay_ms < 0:
                errors.append("delayAfterAction must be >= 0")
        except Exception:
            errors.append(f"Invalid delayAfterAction: {raw_delay}")

        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        inputs_view: Dict[str, Any] = {}
        try:
            start = time.time()
            inputs = self.prepare_inputs(node, context)

            in_params = getattr(node, "inParams", None) or []
            params: Dict[str, Any] = {}
            for param in in_params:
                param_id = getattr(param, "id", None)
                param_name = getattr(param, "name", None) or getattr(param, "fieldKey", None) or param_id
                if not param_name:
                    continue
                if param_id is not None and param_id in inputs:
                    params[str(param_name)] = inputs[param_id]
                    continue
                if param_name in inputs:
                    params[str(param_name)] = inputs[param_name]

            for param in in_params:
                param_id = getattr(param, "id", None)
                param_name = str(getattr(param, "name", None) or "").strip()
                if not param_name:
                    continue
                if param_id is not None and param_id in inputs:
                    inputs_view[param_name] = inputs[param_id]
                    continue
                if param_name in inputs:
                    inputs_view[param_name] = inputs[param_name]
                    continue
                inputs_view[param_name] = None

            raw_asr_id = getattr(node, "asrId", None)
            resolved_asr_id = context.resolve_value(raw_asr_id) if isinstance(raw_asr_id, str) else raw_asr_id
            asr_id = str(resolved_asr_id).strip() if resolved_asr_id is not None else ""
            asr_id = asr_id if asr_id else None

            raw_audio_path = getattr(node, "audioOSSPath", None)
            audio_file_path = ""
            if raw_audio_path is not None and str(raw_audio_path).strip():
                audio_file_path = str(self._render_template(str(raw_audio_path), params, context, ",") or "").strip()
            else:
                fallback = params.get("audioOSSPath")
                audio_file_path = str(self._stringify(fallback, ",") or "").strip() if fallback is not None else ""

            audio_file_path = str(audio_file_path or "").strip()
            if not audio_file_path:
                raise ValueError(i18n_t("errors.audio_url_cannot_be_empty"))

            def _is_http_url(s: str) -> bool:
                t = (s or "").strip().lower()
                return t.startswith("http://") or t.startswith("https://")

            if not _is_http_url(audio_file_path):
                raise ValueError(i18n_t("errors.audio_url_must_start_with_http"))

            if inputs_view.get("audioOSSPath") in (None, ""):
                inputs_view["audioOSSPath"] = audio_file_path

            raw_params = getattr(node, "params", None)
            resolved_params = self._deep_resolve(raw_params, context)
            req_params = resolved_params if isinstance(resolved_params, dict) and resolved_params else None

            loop = asyncio.get_running_loop()
            resp = await loop.run_in_executor(
                None,
                lambda: recognize(
                    Ai.AsrRecognizeInput(
                        audioFilePath=audio_file_path,
                        asrId=asr_id,
                        params=req_params,
                    )
                ),
            )
            ok = bool(resp.get("isOk", False)) if isinstance(resp, dict) else False

            if not ok:
                msg = ""
                if isinstance(resp, dict):
                    msg = str(resp.get("message") or "").strip()
                raise ValueError(msg or "asr失败")

            data = resp.get("data") if isinstance(resp, dict) else None
            text = ""
            task_id = None
            actual_asr_id = asr_id
            if isinstance(data, dict):
                text = str(data.get("text") or "").strip()
                tid = str(data.get("taskId") or "").strip()
                task_id = tid if tid else None
                aid = str(data.get("asrId") or "").strip()
                if aid:
                    actual_asr_id = aid

            if not text:
                raise ValueError(i18n_t("errors.asr_returned_no_text"))

            result = {
                "success": True,
                "raw": resp,
                "asrId": actual_asr_id,
                "taskId": task_id,
                "audioFilePath": audio_file_path,
                "text": text,
                "timeUsedMs": int((time.time() - start) * 1000),
            }

            delay_ms = self._resolve_delay_ms(node, context)
            if delay_ms > 0:
                await asyncio.sleep(delay_ms / 1000.0)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs={
                    **inputs_view,
                    "asrId": actual_asr_id,
                    "audioFilePath": audio_file_path,
                    "params": req_params,
                    "text": text,
                },
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs_view or inputs)

    @staticmethod
    def _resolve_delay_ms(node: Any, context: ExecutionContext) -> int:
        raw = getattr(node, "delayAfterAction", 0)
        v = context.resolve_value(raw) if isinstance(raw, str) else raw
        try:
            delay_ms = int(v or 0)
        except Exception:
            delay_ms = 0
        return max(0, delay_ms)

    def _deep_resolve(self, value: Any, context: ExecutionContext) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            return context.resolve_value(value)
        if isinstance(value, list):
            return [self._deep_resolve(v, context) for v in value]
        if isinstance(value, tuple):
            return [self._deep_resolve(v, context) for v in value]
        if isinstance(value, dict):
            out: Dict[str, Any] = {}
            for k, v in value.items():
                out[str(k)] = self._deep_resolve(v, context)
            return out
        return value

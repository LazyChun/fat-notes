import asyncio
import os
import time
from typing import Any, Dict, TYPE_CHECKING

from .text_executor import TextExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from c_types import Ai
from services.ttsService.ttsService import speak
from services.configService.configService import get_default_audios_path
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Node


def _safe_filename(name: str) -> str:
    s = (name or "").strip()
    if not s:
        return "audio"
    bad = '<>:"/\\|?*\n\r\t'
    for ch in bad:
        s = s.replace(ch, "_")
    s = s.strip(". ")
    return s if s else "audio"


def get_default_audio_path(node_id: str, node_auto_name: str, node_audio_file_type: str) -> str:
    return os.path.join(
        get_default_audios_path(),
        "ttsNodes",
        node_id,
        f"{node_auto_name}.{node_audio_file_type}",
    )


class TTSExecutor(TextExecutor):
    @property
    def node_type(self) -> str:
        return "tts"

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

            raw_tts_id = getattr(node, "ttsId", None)
            resolved_tts_id = context.resolve_value(raw_tts_id) if isinstance(raw_tts_id, str) else raw_tts_id
            tts_id = str(resolved_tts_id).strip() if resolved_tts_id is not None else ""
            tts_id = tts_id if tts_id else None

            auto_play_raw = getattr(node, "autoPlay", True)
            auto_play_v = context.resolve_value(auto_play_raw) if isinstance(auto_play_raw, str) else auto_play_raw
            auto_play = auto_play_v is not False

            raw_template = getattr(node, "text", None)
            text = ""
            if raw_template is not None and str(raw_template).strip():
                text = self._render_template(str(raw_template), params, context, ",")
            else:
                fallback = params.get("text")
                text = self._stringify(fallback, ",") if fallback is not None else ""

            text = str(text or "").strip()
            if not text:
                raise ValueError(i18n_t("errors.text_cannot_be_empty"))

            raw_params = getattr(node, "params", None)
            resolved_params = self._deep_resolve(raw_params, context)
            sys_params = (
                resolved_params
                if isinstance(resolved_params, dict) and len(resolved_params) > 0
                else None
            )

            raw_audio_path = getattr(node, "audioPath", None)
            resolved_audio_path = (
                context.resolve_value(raw_audio_path) if isinstance(raw_audio_path, str) else raw_audio_path
            )
            audio_path = str(resolved_audio_path or "").strip()

            raw_audio_name = getattr(node, "audioName", None)
            resolved_audio_name = (
                context.resolve_value(raw_audio_name) if isinstance(raw_audio_name, str) else raw_audio_name
            )
            audio_name = _safe_filename(str(resolved_audio_name or "").strip()) if str(resolved_audio_name or "").strip() else "audio"

            raw_audio_file_type = getattr(node, "audioFileType", None)
            resolved_audio_file_type = (
                context.resolve_value(raw_audio_file_type)
                if isinstance(raw_audio_file_type, str)
                else raw_audio_file_type
            )
            audio_file_type = str(resolved_audio_file_type or "").strip().lstrip(".").lower()
            audio_file_type = audio_file_type if audio_file_type else "wav"

            audio_file_path = ""
            if not audio_path:
                audio_file_path = get_default_audio_path(str(node.id), audio_name, audio_file_type)
                audio_path = os.path.dirname(audio_file_path)
            else:
                audio_dir = os.path.normpath(audio_path)
                if not os.path.isabs(audio_dir):
                    audio_dir = os.path.normpath(os.path.join(get_default_audios_path(), audio_dir))
                audio_path = audio_dir
                audio_file_path = os.path.join(audio_dir, f"{audio_name}.{audio_file_type}")

            loop = asyncio.get_running_loop()
            resp = await loop.run_in_executor(
                None,
                lambda: speak(
                    Ai.TtsSpeakInput(
                        text=text,
                        ttsId=tts_id,
                        sysParams=sys_params,
                        audioFilePath=audio_file_path,
                        autoPlay=auto_play,
                    )
                )
            )
            ok = bool(resp.get("isOk", False)) if isinstance(resp, dict) else False

            if not ok:
                msg = ""
                if isinstance(resp, dict):
                    msg = str(resp.get("message") or "").strip()
                raise ValueError(msg or "tts失败")

            actual_audio_file_path = audio_file_path
            actual_tts_id = tts_id
            if isinstance(resp, dict):
                data = resp.get("data")
                if isinstance(data, dict):
                    tid = str(data.get("ttsId") or "").strip()
                    if tid:
                        actual_tts_id = tid
                    p = str(data.get("audioFilePath") or "").strip()
                    if p:
                        actual_audio_file_path = p
            actual_ext = os.path.splitext(actual_audio_file_path)[1].lstrip(".").lower()
            if actual_ext and actual_ext != audio_file_type:
                audio_file_type = actual_ext
                try:
                    setattr(node, "audioFileType", actual_ext)
                except Exception:
                    pass

            result = {
                "success": True,
                "raw": resp,
                "ttsId": actual_tts_id,
                "audioPath": audio_path,
                "audioName": audio_name,
                "audioFileType": audio_file_type,
                "audioFilePath": actual_audio_file_path,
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
                    "ttsId": actual_tts_id,
                    "text": text,
                    "sysParams": sys_params,
                    "autoPlay": auto_play,
                    "audioPath": audio_path,
                    "audioName": audio_name,
                    "audioFileType": audio_file_type,
                    "audioFilePath": actual_audio_file_path,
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

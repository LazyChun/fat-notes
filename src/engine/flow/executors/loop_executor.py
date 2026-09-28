from __future__ import annotations

import asyncio
import re
from typing import Any, Dict, List, Optional, TYPE_CHECKING, Tuple

from .base import BaseNodeExecutor
from .registry import DefaultExecutor, NodeExecutorRegistry
from ..context.execution_context import ExecutionContext
from ..context.scope import Scope
from ..core.executor import FlowExecutor
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from ..core.parser import FlowParser
from ..core.scheduler import FlowScheduler
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Flow, LoopNode


_CRON_EVERY_SECONDS_PATTERN = re.compile(r"^\s*\*/(\d+)\s+\*\s+\*\s+\*\s+\*\s+\*\s*$")
_ROOT_PATTERN = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*)")


class LoopExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "loop"

    def __init__(self) -> None:
        self._parser = FlowParser()
        self._scheduler = FlowScheduler()
        self._sub_registry: Optional[NodeExecutorRegistry] = None
        from .iteration_executor import IterationExecutor

        self._iteration_helper = IterationExecutor()

    def _get_sub_executor(self, event_emitter: Any = None) -> FlowExecutor:
        if self._sub_registry is None:
            registry = NodeExecutorRegistry()
            from .start_executor import StartExecutor
            from .end_executor import EndExecutor
            from .code_executor import CodeExecutor
            from .text_executor import TextExecutor
            from .if_executor import IfExecutor
            from .list_var_executor import ListVarExecutor
            from .http_executor import HttpExecutor
            from .expression_executor import ExpressionExecutor
            from .wait_executor import WaitExecutor
            from .in_to_json_executor import InToJsonExecutor
            from .json_to_out_executor import JsonToOutExecutor
            from .var_groups_executor import VarGroupsExecutor
            from .end_loop_executor import EndLoopExecutor
            from .flow_node_executor import FlowNodeExecutor
            from .iteration_executor import IterationExecutor
            from .log_executor import LogExecutor
            from .console_run_executor import ConsoleRunExecutor
            from .document_extractor_executor import DocumentExtractorExecutor
            from .llm_executor import LLMExecutor
            from .agent_executor import AgentExecutor
            from .question_classification_executor import QuestionClassificationExecutor
            from .knowledge_retrieval_executor import KnowledgeRetrievalExecutor
            from .memory_executor import MemoryReadExecutor, MemoryWriteExecutor
            from .sc_input_executor import ScInputExecutor
            from .sc_find_img_executor import ScFindImgExecutor
            from .sc_mouse_click_executor import ScMouseClickExecutor
            from .sc_mouse_move_executor import ScMouseMoveExecutor
            from .sc_launch_close_exe_executor import ScLaunchCloseExeExecutor
            from .sc_read_from_clipboard_executor import ScReadFromClipboardExecutor
            from .tts_executor import TTSExecutor
            from .asr_executor import ASRExecutor
            from .play_audio_executor import PlayAudioExecutor
            from .play_video_executor import PlayVideoExecutor
            from .audio_transcode_executor import AudioTranscodeExecutor
            from .video_transcode_executor import VideoTranscodeExecutor

            flow_executors = [
                FlowNodeExecutor("flow"),
                FlowNodeExecutor("etlFlow"),
                FlowNodeExecutor("screenFlow"),
            ]

            executors = [
                StartExecutor(),
                EndExecutor(),
                EndLoopExecutor(),
                CodeExecutor(),
                TextExecutor(),
                DocumentExtractorExecutor(),
                ConsoleRunExecutor(),
                ScInputExecutor(),
                ScFindImgExecutor(),
                ScMouseClickExecutor(),
                ScMouseMoveExecutor(),
                ScLaunchCloseExeExecutor(),
                ScReadFromClipboardExecutor(),
                IfExecutor(),
                ListVarExecutor(),
                HttpExecutor(),
                ExpressionExecutor(),
                WaitExecutor(),
                InToJsonExecutor(),
                JsonToOutExecutor(),
                VarGroupsExecutor(),
                LogExecutor(),
                LLMExecutor(),
                AgentExecutor(),
                QuestionClassificationExecutor(),
                KnowledgeRetrievalExecutor(),
                MemoryWriteExecutor(),
                MemoryReadExecutor(),
                TTSExecutor(),
                ASRExecutor(),
                PlayAudioExecutor(),
                PlayVideoExecutor(),
                AudioTranscodeExecutor(),
                VideoTranscodeExecutor(),
                IterationExecutor(),
                *flow_executors,
                self,
                DefaultExecutor(),
            ]

            for executor in executors:
                registry.register(executor)

            self._sub_registry = registry
        return FlowExecutor(
            registry=self._sub_registry,
            scheduler=self._scheduler,
            event_emitter=event_emitter,
        )

    def _coerce_flow(self, raw_flow: Any) -> Any:
        if raw_flow is None:
            return None
        if isinstance(raw_flow, dict):
            from c_types.Flow import Flow as FlowModel

            return FlowModel(**raw_flow)
        return raw_flow

    def validate(self, node: "LoopNode") -> ValidationResult:
        errors: List[str] = []

        raw_flow = getattr(node, "flow", None)
        flow = self._coerce_flow(raw_flow)
        if flow is None:
            errors.append("Flow content is empty")
            return ValidationResult(valid=False, errors=errors)

        validation = self._parser.validate(flow, require_end_node=False)
        if not validation.valid:
            errors.extend(validation.errors or [])

        loop_times_type = str(getattr(node, "loopTimesType", "noLimit") or "noLimit").strip()
        if loop_times_type == "custom":
            raw_times = getattr(node, "loopTimes", None)
            try:
                times = int(raw_times or 0)
                if times < 1:
                    errors.append("loopTimes must be >= 1 when loopTimesType is custom")
            except Exception:
                errors.append("loopTimes must be a number")

        cron_type = str(getattr(node, "cronType", "interval") or "interval").strip()
        if cron_type == "interval":
            unit = str(getattr(node, "loopIntervalUnit", "s") or "s").strip()
            unit = "min" if unit == "m" else unit
            if unit not in {"ms", "s", "min", "h", "d"}:
                errors.append(f"Unsupported loopIntervalUnit: {unit}")
            raw_interval = getattr(node, "loopInterval", 0)
            try:
                interval = int(raw_interval or 0)
                if interval < 0:
                    errors.append("loopInterval must be >= 0")
            except Exception:
                errors.append("loopInterval must be a number")
        elif cron_type == "cron":
            cron = str(getattr(node, "cron", "") or "").strip()
            if not cron:
                errors.append("cron is required when cronType is cron")

        return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=validation.warnings)

    def _resolve_dollar_path(
        self,
        expr: str,
        context: ExecutionContext,
        local_vars: Optional[Dict[str, Any]] = None,
    ) -> Any:
        expr = (expr or "").strip()
        if not expr:
            return None

        if expr.endswith("&"):
            expr = expr[:-1].rstrip()

        m = _ROOT_PATTERN.match(expr)
        if not m:
            return None

        root = m.group(1)
        i = m.end()
        segments: List[Any] = []
        while i < len(expr):
            ch = expr[i]
            if ch == ".":
                m2 = re.match(r"\.([A-Za-z_][\w-]*)", expr[i:])
                if not m2:
                    break
                segments.append(m2.group(1))
                i += len(m2.group(0))
                continue
            if ch == "[":
                m3 = re.match(r"\[(\d+)\]", expr[i:])
                if not m3:
                    break
                segments.append(int(m3.group(1)))
                i += len(m3.group(0))
                continue
            break

        current: Any = context.get_variable(root)
        if current is None and local_vars is not None and root in local_vars:
            current = local_vars.get(root)
        for seg in segments:
            if current is None:
                return None
            if isinstance(seg, int):
                if isinstance(current, (list, tuple)) and 0 <= seg < len(current):
                    current = current[seg]
                else:
                    return None
            else:
                if isinstance(current, dict):
                    current = current.get(seg)
                elif hasattr(current, seg):
                    current = getattr(current, seg)
                else:
                    return None
        return current

    def _resolve_loop_value(
        self,
        raw: Any,
        context: ExecutionContext,
        local_vars: Optional[Dict[str, Any]] = None,
    ) -> Any:
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        if raw == "$[varRef]&":
            return None

        resolved = context.resolve_value(raw)
        if resolved is None and raw.startswith("${") and raw.endswith("}"):
            ref_path = raw[2:-1].strip()
            if ref_path and "." not in ref_path and local_vars is not None:
                if ref_path in local_vars:
                    return local_vars.get(ref_path)
        if isinstance(resolved, str) and resolved.startswith("$") and not resolved.startswith("${"):
            return self._resolve_dollar_path(resolved[1:], context, local_vars)
        return resolved

    def _build_loop_items(
        self,
        node: "LoopNode",
        context: ExecutionContext,
        node_inputs: Dict[str, Any],
    ) -> Tuple[List[Any], int]:
        base_cycle: List[Any] = []

        raw_items = getattr(node, "customLoopItems", None) or []
        if raw_items:
            for it in raw_items:
                raw_val = it.get("value") if isinstance(it, dict) else getattr(it, "value", None)
                base_cycle.append(self._resolve_loop_value(raw_val, context, node_inputs))

        loop_times_type = str(getattr(node, "loopTimesType", "noLimit") or "noLimit").strip()
        if loop_times_type == "custom":
            try:
                times = int(getattr(node, "loopTimes", 0) or 0)
            except Exception:
                times = 0
            times = max(1, times)
            if not base_cycle:
                return ([None] * times, 1)
            return (base_cycle * times, len(base_cycle))
        else:
            max_no_limit = 1000
            if not base_cycle:
                return ([None] * max_no_limit, 1)
            cycle_len = len(base_cycle)
            cycles = (max_no_limit + cycle_len - 1) // cycle_len
            items = (base_cycle * cycles)[:max_no_limit]
            return (items, cycle_len)

    def _cron_delay_seconds(self, node: "LoopNode") -> Optional[float]:
        cron_type = str(getattr(node, "cronType", "interval") or "interval").strip()

        if cron_type == "interval":
            raw_interval = getattr(node, "loopInterval", 0)
            try:
                interval = int(raw_interval or 0)
            except Exception:
                interval = 0
            interval = max(0, interval)
            unit = str(getattr(node, "loopIntervalUnit", "s") or "s").strip()
            unit = "min" if unit == "m" else unit
            return self._to_seconds(interval, unit)

        if cron_type == "cron":
            cron = str(getattr(node, "cron", "") or "").strip()
            if not cron:
                return None
            m = _CRON_EVERY_SECONDS_PATTERN.match(cron)
            if not m:
                return None
            try:
                sec = int(m.group(1))
            except Exception:
                return None
            return float(max(0, sec))

        return None

    @staticmethod
    def _to_seconds(time_val: int, unit: str) -> float:
        if unit == "ms":
            return time_val / 1000.0
        if unit == "s":
            return float(time_val)
        if unit in {"min", "m"}:
            return float(time_val) * 60.0
        if unit == "h":
            return float(time_val) * 60.0 * 60.0
        if unit == "d":
            return float(time_val) * 24.0 * 60.0 * 60.0
        raise ValueError(i18n_t("errors.unsupported_loopintervalunit", detail=unit))

    def _aggregate_outputs(self, node: "LoopNode", results_by_index: List[Optional[Dict[str, Any]]]) -> Dict[str, Any]:
        out_params = getattr(node, "outParams", None) or []
        output_flat = bool(getattr(node, "outputFlat", False)) if hasattr(node, "outputFlat") else False

        raw: Dict[str, Any] = {}
        for p in out_params:
            param_id = getattr(p, "id", None)
            if not param_id:
                continue
            param_name = getattr(p, "name", None)
            name_key = str(param_name).strip() if param_name is not None and str(param_name).strip() else None

            collected: List[Any] = []
            for r in results_by_index:
                if r is None:
                    collected.append(None)
                    continue
                if param_id in r:
                    collected.append(r.get(param_id))
                    continue
                if name_key and name_key in r:
                    collected.append(r.get(name_key))
                    continue
                collected.append(None)

            if output_flat and collected and all((x is None) or isinstance(x, (list, tuple)) for x in collected):
                flat: List[Any] = []
                for x in collected:
                    if x is None:
                        continue
                    flat.extend(list(x))
                value: Any = flat
            else:
                value = collected

            raw[str(param_id)] = value
            if name_key and name_key != str(param_id):
                raw[name_key] = value

        return raw

    async def execute(self, node: "LoopNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            items, cycle_len = self._build_loop_items(node, context, inputs)

            raw_flow = getattr(node, "flow", None)
            flow: Optional["Flow"] = self._coerce_flow(raw_flow)
            if flow is None:
                raise ValueError(i18n_t("errors.flow_content_is_empty"))

            graph = self._parser.parse(flow)
            validation = self._parser.validate(flow, require_end_node=False)
            if not validation.valid:
                raise ValueError(i18n_t("errors.flow_validation_failed", detail=validation.errors))

            delay_seconds = self._cron_delay_seconds(node)

            results_by_index: List[Optional[Dict[str, Any]]] = []
            skipped_count = 0
            break_at: Optional[int] = None

            for i, item in enumerate(items):
                item_index = i % cycle_len if cycle_len else i
                context.set_variable(f"{node.id}.$index", i, Scope.FLOW)
                context.set_variable(f"{node.id}.$item", item, Scope.FLOW)
                context.set_variable(f"{node.id}.$items", items, Scope.FLOW)

                if i > 0 and delay_seconds and delay_seconds > 0:
                    await asyncio.sleep(delay_seconds)

                if self._iteration_helper._hit_break(node, context, item, item_index, items, inputs):
                    break_at = i
                    break

                if self._iteration_helper._hit_continue(node, context, item, item_index, items, inputs):
                    results_by_index.append(None)
                    skipped_count += 1
                    continue

                sub_inputs = dict(inputs)
                for p in (getattr(node, "inParams", None) or []):
                    pid = getattr(p, "id", None)
                    if not pid:
                        continue
                    sub_inputs[f"{node.id}.{pid}"] = inputs.get(pid)
                sub_inputs["item"] = item
                sub_inputs["index"] = item_index
                sub_inputs["items"] = items
                sub_context = ExecutionContext(
                    session_id=f"{context.session_id}:{node.id}:{i}",
                    flow=flow,
                    graph=graph,
                    inputs=sub_inputs,
                    parent=context,
                )
                sub_context.event_emitter = getattr(context, "event_emitter", None)
                sub_result = await self._get_sub_executor(getattr(context, "event_emitter", None)).execute(sub_context)
                if not sub_result.success:
                    raise ValueError(sub_result.error or "Sub-flow execution failed")
                sub_outputs = sub_result.outputs or {}
                loop_action = sub_outputs.get("_loopAction")
                results_by_index.append(
                    {k: v for k, v in sub_outputs.items() if not str(k).startswith("_")}
                )
                if loop_action == "break":
                    break_at = break_at if break_at is not None else i
                    break

            raw: Dict[str, Any] = {}
            out_params = getattr(node, "outParams", None) or []
            if out_params:
                raw.update(self._aggregate_outputs(node, results_by_index))

            raw["count"] = len(results_by_index)
            raw["skippedCount"] = skipped_count
            raw["items"] = items
            raw["results"] = results_by_index
            if break_at is not None:
                raw["breakAt"] = break_at

            outputs = self.build_outputs(node, raw)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
                logs=[f"Loop executed ({len(results_by_index)} iterations)"],
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

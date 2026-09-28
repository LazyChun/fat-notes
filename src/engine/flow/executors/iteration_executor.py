from __future__ import annotations

import asyncio
import re
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from .registry import DefaultExecutor, NodeExecutorRegistry
from ..context.execution_context import ExecutionContext
from ..core.executor import FlowExecutor
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from ..core.parser import FlowParser
from ..core.scheduler import FlowScheduler
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Flow, IterationNode


_INT_PATTERN = re.compile(r"^-?\d+$")
_FLOAT_PATTERN = re.compile(r"^-?\d+(\.\d+)?$")


class IterationExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "iteration"

    def __init__(self) -> None:
        self._parser = FlowParser()
        self._scheduler = FlowScheduler()
        self._sub_registry: Optional[NodeExecutorRegistry] = None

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
            from .loop_executor import LoopExecutor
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
            from .computer_performance_executor import ComputerPerformanceExecutor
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
                ComputerPerformanceExecutor(),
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
                *flow_executors,
                LoopExecutor(),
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

    def validate(self, node: "IterationNode") -> ValidationResult:
        errors: List[str] = []

        raw_flow = getattr(node, "flow", None)
        flow = self._coerce_flow(raw_flow)
        if flow is None:
            errors.append("Flow content is empty")
            return ValidationResult(valid=False, errors=errors)

        validation = self._parser.validate(flow, require_end_node=False)
        if not validation.valid:
            errors.extend(validation.errors or [])

        parallel_max = getattr(node, "parallelMax", None)
        try:
            if parallel_max is not None and int(parallel_max) < 1:
                errors.append("parallelMax must be >= 1")
        except Exception:
            errors.append("parallelMax must be a number")

        return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=validation.warnings)

    def _pick_input_list(self, inputs: Dict[str, Any]) -> List[Any]:
        if "input" in inputs:
            v = inputs.get("input")
            return list(v) if isinstance(v, (list, tuple)) else []

        for v in inputs.values():
            if isinstance(v, (list, tuple)):
                return list(v)
        return []

    def _get_obj_value(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _resolve_operand(
        self,
        raw: Any,
        item: Any,
        index: int,
        items: List[Any],
        node_inputs: Dict[str, Any],
        context: ExecutionContext,
    ) -> Any:
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        text = raw.strip()
        if text.startswith("$") and len(text) > 1:
            expr = text[1:]
            if expr == "[x]":
                return item
            if expr == "[x].index":
                return index
            if expr.startswith("[x]."):
                return self._get_by_dot_path(item, expr[len("[x].") :])
            if expr == "item":
                return item
            if expr == "index":
                return index
            if expr == "items":
                return items

            resolved = self._resolve_input_x(expr, item)
            if resolved is not None or expr.startswith("input[x]"):
                return resolved

            if expr in node_inputs:
                return node_inputs.get(expr)

            v = context.get_variable(expr)
            if v is not None:
                return v

        return context.resolve_value(text)

    def _resolve_input_x(self, expr: str, item: Any) -> Any:
        if not expr.startswith("input[x]"):
            return None
        rest = expr[len("input[x]") :]
        if not rest:
            return item
        if rest.startswith("."):
            return self._get_by_dot_path(item, rest[1:])
        return item

    def _get_by_dot_path(self, obj: Any, path: str) -> Any:
        current = obj
        for part in [p for p in path.split(".") if p]:
            if current is None:
                return None
            if isinstance(current, dict):
                current = current.get(part)
            elif hasattr(current, part):
                current = getattr(current, part)
            else:
                return None
        return current

    def _compare(self, value: Any, compare_value: Any, operation: str) -> bool:
        try:
            op = (operation or "").strip()
            if op == "contain":
                return str(compare_value) in str(value) if value is not None and compare_value is not None else False
            if op == "notContain":
                return (
                    str(compare_value) not in str(value)
                    if value is not None and compare_value is not None
                    else True
                )

            a = self._coerce_scalar(value)
            b = self._coerce_scalar(compare_value)

            if op == "equal":
                return a == b
            if op == "notEqual":
                return a != b
            if op == "greater":
                return a > b
            if op == "less":
                return a < b
            if op == "greaterOrEqual":
                return a >= b
            if op == "lessOrEqual":
                return a <= b
            return False
        except Exception:
            return False

    def _coerce_scalar(self, value: Any) -> Any:
        if not isinstance(value, str):
            return value
        text = value.strip()
        if _INT_PATTERN.fullmatch(text):
            try:
                return int(text)
            except Exception:
                return value
        if _FLOAT_PATTERN.fullmatch(text):
            try:
                return float(text)
            except Exception:
                return value
        return value

    def _evaluate_condition_group(
        self,
        group: Any,
        item: Any,
        index: int,
        items: List[Any],
        node_inputs: Dict[str, Any],
        context: ExecutionContext,
    ) -> bool:
        condition_items = self._get_obj_value(group, "items") or []
        if not condition_items:
            return True

        logic_op = (self._get_obj_value(group, "logicOperation") or "and").lower()
        results: List[bool] = []
        for it in condition_items:
            value = self._resolve_operand(
                self._get_obj_value(it, "value"),
                item=item,
                index=index,
                items=items,
                node_inputs=node_inputs,
                context=context,
            )
            compare_value = self._resolve_operand(
                self._get_obj_value(it, "compareValue"),
                item=item,
                index=index,
                items=items,
                node_inputs=node_inputs,
                context=context,
            )
            operation = self._get_obj_value(it, "operation") or "equal"
            results.append(self._compare(value, compare_value, operation))

        if logic_op == "or":
            return any(results)
        return all(results)

    def _hit_conditions(
        self,
        groups: List[Any],
        groups_logic: str,
        item: Any,
        index: int,
        items: List[Any],
        node_inputs: Dict[str, Any],
        context: ExecutionContext,
    ) -> bool:
        if not groups:
            return False

        logic_op = (groups_logic or "and").lower()
        results = [
            self._evaluate_condition_group(
                g,
                item=item,
                index=index,
                items=items,
                node_inputs=node_inputs,
                context=context,
            )
            for g in groups
        ]
        if logic_op == "or":
            return any(results)
        return all(results)

    def _hit_break(
        self,
        node: "IterationNode",
        context: ExecutionContext,
        item: Any,
        index: int,
        items: List[Any],
        node_inputs: Dict[str, Any],
    ) -> bool:
        groups = getattr(node, "breakConditions", None) or []
        logic = getattr(node, "breakConditionsLogicOperation", None) or "and"
        return self._hit_conditions(groups, logic, item, index, items, node_inputs, context)

    def _hit_continue(
        self,
        node: "IterationNode",
        context: ExecutionContext,
        item: Any,
        index: int,
        items: List[Any],
        node_inputs: Dict[str, Any],
    ) -> bool:
        groups = getattr(node, "continueConditions", None) or []
        logic = getattr(node, "continueConditionsLogicOperation", None) or "and"
        return self._hit_conditions(groups, logic, item, index, items, node_inputs, context)

    def _aggregate(self, node: "IterationNode", results_by_index: List[Optional[Dict[str, Any]]]) -> Dict[str, Any]:
        out_params = getattr(node, "outParams", None) or []
        output_flat = bool(getattr(node, "outputFlat", True))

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

    async def execute(self, node: "IterationNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            items = self._pick_input_list(inputs)

            raw_flow = getattr(node, "flow", None)
            flow: Optional["Flow"] = self._coerce_flow(raw_flow)
            if flow is None:
                raise ValueError(i18n_t("errors.flow_content_is_empty"))

            graph = self._parser.parse(flow)
            validation = self._parser.validate(flow, require_end_node=False)
            if not validation.valid:
                raise ValueError(i18n_t("errors.flow_validation_failed", detail=validation.errors))

            parallel = bool(getattr(node, "parallelMode", False))
            max_parallel = int(getattr(node, "parallelMax", 1) or 1)
            max_parallel = max(1, max_parallel)
            sem = asyncio.Semaphore(max_parallel)

            stop_at = len(items)
            for i, item in enumerate(items):
                if self._hit_break(node, context, item, i, items, inputs):
                    stop_at = i
                    break

            run_items = items[:stop_at]
            results_by_index: List[Optional[Dict[str, Any]]] = [None] * len(run_items)
            break_event = asyncio.Event()
            break_index: Optional[int] = None

            async def run_sub_flow(i: int, item: Any) -> None:
                nonlocal break_index
                if break_event.is_set():
                    return
                async with sem:
                    if break_event.is_set():
                        return
                    sub_inputs = dict(inputs)
                    sub_inputs["item"] = item
                    sub_inputs["index"] = i
                    sub_inputs["items"] = run_items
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
                    results_by_index[i] = {
                        k: v for k, v in sub_outputs.items() if not str(k).startswith("_")
                    }
                    if loop_action == "break":
                        if break_index is None or i < break_index:
                            break_index = i
                        break_event.set()

            if not parallel:
                for i, item in enumerate(run_items):
                    if self._hit_break(node, context, item, i, run_items, inputs):
                        results_by_index = results_by_index[:i]
                        break
                    if self._hit_continue(node, context, item, i, run_items, inputs):
                        results_by_index[i] = None
                        continue
                    await run_sub_flow(i, item)
                    if break_event.is_set():
                        cut = (break_index + 1) if break_index is not None else (i + 1)
                        results_by_index = results_by_index[:cut]
                        break
            else:
                tasks: List["asyncio.Task[None]"] = []
                for i, item in enumerate(run_items):
                    if self._hit_continue(node, context, item, i, run_items, inputs):
                        results_by_index[i] = None
                        continue
                    tasks.append(asyncio.create_task(run_sub_flow(i, item)))
                if tasks:
                    await asyncio.gather(*tasks)
                if break_index is not None:
                    results_by_index = results_by_index[: break_index + 1]

            raw = self._aggregate(node, results_by_index)
            outputs = self.build_outputs(node, raw)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
                logs=[f"Iteration executed ({len(results_by_index)} items)"],
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

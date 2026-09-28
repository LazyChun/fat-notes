# Flow node executor
from __future__ import annotations

from typing import Any, Dict, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from .registry import DefaultExecutor, NodeExecutorRegistry
from ..context.execution_context import ExecutionContext
from ..core.executor import FlowExecutor
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from ..core.parser import FlowParser
from ..core.scheduler import FlowScheduler
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import FlowNode, Flow


class FlowNodeExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return self._node_type

    def __init__(self, node_type: str = "flow") -> None:
        self._node_type = str(node_type or "").strip() or "flow"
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
            from .iteration_executor import IterationExecutor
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
            from .sc_find_color_executor import ScFindColorExecutor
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
                ScFindColorExecutor(),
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
                IterationExecutor(),
                LoopExecutor(),
                *flow_executors,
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

    def validate(self, node: "FlowNode") -> ValidationResult:
        errors = []

        raw_flow = getattr(node, "flow", None)
        flow = self._coerce_flow(raw_flow)
        if flow is None:
            errors.append("Flow content is empty")
            return ValidationResult(valid=False, errors=errors)

        validation = self._parser.validate(flow)
        if not validation.valid:
            errors.extend(validation.errors or [])

        return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=validation.warnings)

    async def execute(self, node: "FlowNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            
            # Clean inputs to prefer name over id to avoid duplication
            clean_inputs = {}
            if hasattr(node, "inParams") and node.inParams:
                for param in node.inParams:
                    val = inputs.get(param.id)
                    key = param.name if param.name else param.id
                    clean_inputs[key] = val
            else:
                clean_inputs = inputs

            raw_flow = getattr(node, "flow", None)
            flow = self._coerce_flow(raw_flow)
            if flow is None:
                raise ValueError(i18n_t("errors.flow_content_is_empty"))

            graph = self._parser.parse(flow)
            validation = self._parser.validate(flow)
            if not validation.valid:
                raise ValueError(i18n_t("errors.flow_validation_failed", detail=validation.errors))

            sub_context = ExecutionContext(
                session_id=f"{context.session_id}:{node.id}",
                flow=flow,
                graph=graph,
                inputs=clean_inputs,
                parent=context,
            )
            sub_context.event_emitter = getattr(context, "event_emitter", None)
            sub_result = await self._get_sub_executor(getattr(context, "event_emitter", None)).execute(sub_context)
            if not sub_result.success:
                raise ValueError(sub_result.error or "Sub-flow execution failed")

            outputs = self.build_outputs(node, sub_result.outputs or {})
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=clean_inputs,
                logs=[f"Sub-flow executed successfully ({len(outputs)} outputs)"],
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

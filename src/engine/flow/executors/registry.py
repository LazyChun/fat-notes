# Node executor registry
from typing import Dict, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from ..error.exceptions import ExecutorNotFoundError

if TYPE_CHECKING:
    pass


class DefaultExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "*"

    async def execute(self, node, context: ExecutionContext) -> NodeExecutionResult:
        inputs = {}
        try:
            inputs = self.prepare_inputs(node, context)
            outputs = {}

            out_params = getattr(node, 'outParams', None) or []
            if out_params:
                for param in out_params:
                    param_id = getattr(param, 'id', None)
                    param_name = getattr(param, 'name', None)
                    out_key = (
                        str(param_name).strip()
                        if param_name is not None and str(param_name).strip()
                        else str(param_id)
                    )
                    if not param_id:
                        continue

                    if param_id in inputs:
                        outputs[out_key] = inputs[param_id]
                        continue

                    var_ref = getattr(param, 'varRef', None)
                    if var_ref is not None:
                        outputs[out_key] = context.resolve_var_ref(var_ref)
                        continue

                    value = getattr(param, 'value', None)
                    if value is not None:
                        outputs[out_key] = context.resolve_value(value)
                        continue

                    outputs[out_key] = context.get_variable(param_id)
            else:
                outputs = inputs

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)


class NodeExecutorRegistry:
    """
    Registry for node executors.
    Manages registration and lookup of executors by node type.
    """

    def __init__(self):
        self._executors: Dict[str, BaseNodeExecutor] = {}

    def register(self, executor: BaseNodeExecutor) -> None:
        """
        Register a node executor.
        
        Args:
            executor: The executor instance to register
        """
        self._executors[executor.node_type] = executor

    def get(self, node_type: str) -> Optional[BaseNodeExecutor]:
        """
        Get an executor for a node type.
        
        Args:
            node_type: The type of node to get executor for
            
        Returns:
            The executor or None if not found
        """
        return self._executors.get(node_type)

    def get_required(self, node_type: str) -> BaseNodeExecutor:
        """
        Get an executor for a node type, raising an error if not found.
        
        Args:
            node_type: The type of node to get executor for
            
        Returns:
            The executor
            
        Raises:
            ExecutorNotFoundError: If no executor is registered for the type
        """
        executor = self.get(node_type)
        if executor is None:
            raise ExecutorNotFoundError(node_type)
        return executor

    def has(self, node_type: str) -> bool:
        """
        Check if an executor is registered for a node type.
        
        Args:
            node_type: The node type to check
            
        Returns:
            True if an executor is registered
        """
        return node_type in self._executors

    def unregister(self, node_type: str) -> Optional[BaseNodeExecutor]:
        """
        Unregister an executor for a node type.
        
        Args:
            node_type: The node type to unregister
            
        Returns:
            The removed executor or None
        """
        return self._executors.pop(node_type, None)

    def list_types(self) -> list:
        """
        List all registered node types.
        
        Returns:
            List of registered node type names
        """
        return list(self._executors.keys())

    def register_default_executors(self) -> None:
        """
        Register the default set of executors for built-in node types.
        This should be called after all executor modules are imported.
        """
        # Import here to avoid circular imports
        from .start_executor import StartExecutor
        from .end_executor import EndExecutor
        from .code_executor import CodeExecutor
        from .flow_node_executor import FlowNodeExecutor
        from .text_executor import TextExecutor
        from .if_executor import IfExecutor
        from .list_var_executor import ListVarExecutor
        from .http_executor import HttpExecutor
        from .expression_executor import ExpressionExecutor
        from .wait_executor import WaitExecutor
        from .in_to_json_executor import InToJsonExecutor
        from .json_to_out_executor import JsonToOutExecutor
        from .var_groups_executor import VarGroupsExecutor
        from .log_executor import LogExecutor
        from .ds_add_executor import DsAddExecutor
        from .ds_delete_executor import DsDeleteExecutor
        from .ds_query_executor import DsQueryExecutor
        from .ds_update_executor import DsUpdateExecutor
        from .end_loop_executor import EndLoopExecutor
        from .iteration_executor import IterationExecutor
        from .loop_executor import LoopExecutor
        from .llm_executor import LLMExecutor
        from .agent_executor import AgentExecutor
        from .question_classification_executor import QuestionClassificationExecutor
        from .knowledge_retrieval_executor import KnowledgeRetrievalExecutor
        from .memory_executor import MemoryReadExecutor, MemoryWriteExecutor
        from .tts_executor import TTSExecutor
        from .asr_executor import ASRExecutor
        from .console_run_executor import ConsoleRunExecutor
        from .sc_input_executor import ScInputExecutor
        from .sc_open_file_executor import ScOpenFileExecutor
        from .sc_computer_executor import ScComputerExecutor
        from .sc_browser_open_web_page_executor import ScBrowserOpenWebPageExecutor
        from .sc_browser_close_web_page_executor import ScBrowserCloseWebPageExecutor
        from .sc_browser_refresh_web_page_executor import ScBrowserRefreshWebPageExecutor
        from .sc_browser_click_web_element_executor import ScBrowserClickWebElementExecutor
        from .sc_browser_input_text_executor import ScBrowserInputTextExecutor
        from .sc_browser_check_web_element_executor import ScBrowserCheckWebElementExecutor
        from .sc_browser_hover_web_element_executor import ScBrowserHoverWebElementExecutor
        from .sc_browser_drag_web_element_executor import ScBrowserDragWebElementExecutor
        from .sc_browser_scroll_web_element_executor import ScBrowserScrollWebElementExecutor
        from .sc_browser_download_file_executor import ScBrowserDownloadFileExecutor
        from .sc_browser_upload_file_executor import ScBrowserUploadFileExecutor
        from .sc_browser_get_web_element_data_executor import ScBrowserGetWebElementDataExecutor
        from .sc_browser_select_web_element_executor import ScBrowserSelectWebElementExecutor
        from .sc_find_color_executor import ScFindColorExecutor
        from .sc_find_img_executor import ScFindImgExecutor
        from .sc_mouse_click_executor import ScMouseClickExecutor
        from .sc_mouse_move_executor import ScMouseMoveExecutor
        from .play_audio_executor import PlayAudioExecutor
        from .play_video_executor import PlayVideoExecutor
        from .audio_transcode_executor import AudioTranscodeExecutor
        from .video_transcode_executor import VideoTranscodeExecutor
        from .image_transcode_executor import ImageTranscodeExecutor
        from .sc_keyboard_click_executor import ScKeyboardClickExecutor
        from .sc_find_text_executor import ScFindTextExecutor
        from .sc_launch_close_exe_executor import ScLaunchCloseExeExecutor
        from .sc_read_from_clipboard_executor import ScReadFromClipboardExecutor
        from .sc_screenshot_executor import ScScreenshotExecutor
        from .sc_scroll_executor import ScScrollExecutor
        from .sc_write_to_clipboard_executor import ScWriteToClipboardExecutor
        from .computer_performance_executor import ComputerPerformanceExecutor
        from .document_extractor_executor import DocumentExtractorExecutor

        executors = [
            StartExecutor(),
            EndExecutor(),
            CodeExecutor(),
            FlowNodeExecutor("flow"),
            FlowNodeExecutor("etlFlow"),
            FlowNodeExecutor("screenFlow"),
            ScInputExecutor(),
            ScOpenFileExecutor(),
            ScComputerExecutor(),
            ComputerPerformanceExecutor(),
            ScBrowserOpenWebPageExecutor(),
            ScBrowserCloseWebPageExecutor(),
            ScBrowserRefreshWebPageExecutor(),
            ScBrowserClickWebElementExecutor(),
            ScBrowserInputTextExecutor(),
            ScBrowserCheckWebElementExecutor(),
            ScBrowserHoverWebElementExecutor(),
            ScBrowserDragWebElementExecutor(),
            ScBrowserScrollWebElementExecutor(),
            ScBrowserSelectWebElementExecutor(),
            ScBrowserDownloadFileExecutor(),
            ScBrowserUploadFileExecutor(),
            ScBrowserGetWebElementDataExecutor(),
            ScFindColorExecutor(),
            ScFindImgExecutor(),
            ScMouseClickExecutor(),
            ScMouseMoveExecutor(),
            PlayAudioExecutor(),
            PlayVideoExecutor(),
            AudioTranscodeExecutor(),
            VideoTranscodeExecutor(),
            ImageTranscodeExecutor(),
            ScKeyboardClickExecutor(),
            ScFindTextExecutor(),
            ScLaunchCloseExeExecutor(),
            ScReadFromClipboardExecutor(),
            ScScreenshotExecutor(),
            ScScrollExecutor(),
            ScWriteToClipboardExecutor(),
            TextExecutor(),
            DocumentExtractorExecutor(),
            ConsoleRunExecutor(),
            IfExecutor(),
            ListVarExecutor(),
            HttpExecutor(),
            ExpressionExecutor(),
            WaitExecutor(),
            InToJsonExecutor(),
            JsonToOutExecutor(),
            VarGroupsExecutor(),
            LogExecutor(),
            DsAddExecutor(),
            DsDeleteExecutor(),
            DsQueryExecutor(),
            DsUpdateExecutor(),
            EndLoopExecutor(),
            IterationExecutor(),
            LoopExecutor(),
            LLMExecutor(),
            AgentExecutor(),
            QuestionClassificationExecutor(),
            KnowledgeRetrievalExecutor(),
            MemoryWriteExecutor(),
            MemoryReadExecutor(),
            TTSExecutor(),
            ASRExecutor(),
            DefaultExecutor(),
        ]
        
        for executor in executors:
            self.register(executor)

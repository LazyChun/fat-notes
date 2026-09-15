# Flow executor - coordinates node execution
import asyncio
import re
import time
from typing import Dict, Any, List, Optional, TYPE_CHECKING

from .models import (
    ExecutionGraph, FlowResult, FlowStatus, ExecutionStatus,
    NodeExecutionResult, NodeState
)
from .parser import FlowParser
from .scheduler import FlowScheduler
from ..context.execution_context import ExecutionContext, NodeOutput
from ..executors.registry import NodeExecutorRegistry
from ..error.exceptions import (
    FlowEngineError, NodeExecutionError, NodeTimeoutError, ExecutorNotFoundError, LoopBreakSignal
)

if TYPE_CHECKING:
    from c_types.Flow import Flow, Node
    from ..events.emitter import EventEmitter

from ..events.emitter import FlowEvent, FlowEventType


_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{12}$"
)


def _is_uuid_like(value: str) -> bool:
    return bool(_UUID_RE.match(value))


def _build_inputs_view(node: Any, resolved_inputs: Dict[Any, Any]) -> Dict[str, Any]:
    data = resolved_inputs or {}
    in_params = getattr(node, "inParams", None) or []
    if not in_params:
        return {str(k): v for k, v in data.items() if not _is_uuid_like(str(k))}

    view: Dict[str, Any] = {}
    for p in in_params:
        pid = getattr(p, "id", None)
        pname = str(getattr(p, "name", "") or "").strip()
        if pname:
            if pid is not None and pid in data:
                view[pname] = data[pid]
            elif pname in data:
                view[pname] = data[pname]
        else:
            if pid is None:
                continue
            pid_str = str(pid)
            if pid in data and not _is_uuid_like(pid_str):
                view[pid_str] = data[pid]
            elif pid_str in data and not _is_uuid_like(pid_str):
                view[pid_str] = data[pid_str]
    return view


def _format_error(err: object) -> Optional[str]:
    if err is None:
        return None
    if isinstance(err, BaseException):
        s = str(err).strip()
        return s if s else repr(err)
    s = str(err).strip()
    return s if s else repr(err)


class FlowExecutor:
    """
    Coordinates the execution of a flow.
    
    Responsibilities:
    - Execute nodes in the correct order
    - Handle parallel execution where possible
    - Manage errors and retries
    - Track execution progress
    """

    def __init__(
        self,
        registry: NodeExecutorRegistry,
        scheduler: FlowScheduler,
        error_handler: Any = None,
        event_emitter: Optional['EventEmitter'] = None
    ):
        self._registry = registry
        self._scheduler = scheduler
        self._error_handler = error_handler
        self._event_emitter = event_emitter

    async def execute(self, context: ExecutionContext) -> FlowResult:
        """
        Execute the flow from start to finish.
        
        Args:
            context: The execution context with flow and inputs
            
        Returns:
            FlowResult with execution outcome
        """
        start_time = time.time()
        context.start_time = start_time
        context.status = FlowStatus.RUNNING
        context.event_emitter = self._event_emitter
        
        try:
            # Execute nodes until no more are ready
            while True:
                # Get nodes ready for execution
                ready_nodes = self._scheduler.get_next_nodes(
                    context.graph, context
                )
                
                if not ready_nodes:
                    # No more nodes to execute
                    break
                
                # Execute all ready nodes (potentially in parallel)
                print(f"DEBUG: Executing ready nodes: {[n.node_id for n in ready_nodes]}")
                results = await self._execute_nodes(ready_nodes, context)
                
                # Check for failures
                for node_id, result in results.items():
                    # Enhanced logging with node type and error details
                    node = context.graph.nodes.get(node_id)
                    node_type = getattr(node, 'type', 'unknown') if node else 'unknown'
                    err_text = _format_error(result.error)
                    error_msg = f", Error: {err_text}" if err_text else ""
                    print(f"DEBUG: Node {node_id} ({node_type}) finished with status {result.status}{error_msg}")

                    if not result.is_success() and result.status != ExecutionStatus.SKIPPED:
                        # Check if we should abort
                        if not self._should_continue_on_error(node_id, context):
                            context.status = FlowStatus.FAILED
                            context.end_time = time.time()
                            
                            return FlowResult(
                                session_id=context.session_id,
                                success=False,
                                outputs={},
                                error=_format_error(result.error) or "Execution failed",
                                duration_ms=(time.time() - start_time) * 1000,
                                execution_path=context.execution_path
                            )

            uncompleted = [
                node_id
                for node_id in context.graph.topological_order
                if not context.is_node_completed(node_id)
            ]
            if uncompleted:
                context.status = FlowStatus.FAILED
                context.end_time = time.time()
                return FlowResult(
                    session_id=context.session_id,
                    success=False,
                    outputs=self._collect_final_outputs(context),
                    error=f"Flow stopped with unexecutable nodes: {uncompleted}",
                    duration_ms=(context.end_time - start_time) * 1000,
                    execution_path=context.execution_path
                )

            outputs = self._collect_final_outputs(context)

            context.status = FlowStatus.COMPLETED
            context.end_time = time.time()

            return FlowResult(
                session_id=context.session_id,
                success=True,
                outputs=outputs,
                duration_ms=(context.end_time - start_time) * 1000,
                execution_path=context.execution_path
            )

        except LoopBreakSignal:
            context.status = FlowStatus.COMPLETED
            context.end_time = time.time()
            return FlowResult(
                session_id=context.session_id,
                success=True,
                outputs={"_loopAction": "break"},
                duration_ms=(context.end_time - start_time) * 1000,
                execution_path=context.execution_path
            )

        except Exception as e:
            context.status = FlowStatus.FAILED
            context.end_time = time.time()
            
            return FlowResult(
                session_id=context.session_id,
                success=False,
                outputs={},
                error=_format_error(e),
                duration_ms=(time.time() - start_time) * 1000,
                execution_path=context.execution_path
            )

    async def _execute_nodes(
        self,
        nodes: list,
        context: ExecutionContext
    ) -> Dict[str, NodeExecutionResult]:
        """
        Execute a batch of nodes.
        
        Nodes in the same batch can be executed in parallel since
        they have no dependencies on each other.
        
        Args:
            nodes: List of ScheduledNode objects to execute
            context: Execution context
            
        Returns:
            Dict mapping node_id to execution result
        """
        results = {}
        
        # For parallel execution, create tasks for all nodes
        if len(nodes) > 1:
            tasks = [
                asyncio.create_task(
                    self._execute_single_node(
                        scheduled_node.node,
                        context,
                        should_skip=scheduled_node.should_skip
                    )
                )
                for scheduled_node in nodes
            ]

            task_results = await asyncio.gather(*tasks, return_exceptions=True)
            
            for i, scheduled_node in enumerate(nodes):
                result = task_results[i]
                if isinstance(result, Exception):
                    if isinstance(result, LoopBreakSignal):
                        for t in tasks:
                            if not t.done():
                                t.cancel()
                        raise result
                    result = NodeExecutionResult(
                        status=ExecutionStatus.FAILED,
                        outputs={},
                        error=result
                    )
                results[scheduled_node.node_id] = result
        else:
            # Sequential execution for single node
            for scheduled_node in nodes:
                result = await self._execute_single_node(
                    scheduled_node.node,
                    context,
                    should_skip=scheduled_node.should_skip
                )
                results[scheduled_node.node_id] = result
        
        return results

    async def _execute_single_node(
        self,
        node: 'Node',
        context: ExecutionContext,
        should_skip: bool = False
    ) -> NodeExecutionResult:
        """
        Execute a single node.
        
        Args:
            node: The node to execute
            context: Execution context
            should_skip: Whether to skip execution
            
        Returns:
            NodeExecutionResult
        """
        node_id = node.id
        node_type = str(getattr(node, 'type', '') or '').strip()

        # Handle skipping
        if should_skip:
            result = NodeExecutionResult(
                status=ExecutionStatus.SKIPPED,
                outputs={},
                duration_ms=0
            )
            context.set_node_output(node_id, NodeOutput(
                status=ExecutionStatus.SKIPPED,
                outputs={},
                timestamp=time.time()
            ))
            
            if self._event_emitter:
                await self._event_emitter.emit(FlowEvent(
                    type=FlowEventType.NODE_END,
                    session_id=context.session_id,
                    data={
                        "node_id": node_id,
                        "success": True,
                        "inputs": {},
                        "outputs": {},
                        "status": ExecutionStatus.SKIPPED.value,
                        "error": None
                    }
                ))
            
            return result

        # Record node start
        context.record_node_start(node_id)
        start_time = time.time()
        
        try:
            if self._event_emitter:
                await self._event_emitter.emit(FlowEvent(
                    type=FlowEventType.NODE_START,
                    session_id=context.session_id,
                    data={
                        "node_id": node_id,
                        "node_type": node_type
                    }
                ))
                # Yield control to event loop to allow events to be sent todo 只在runFlowTest时执行,正常执行flow要跳过，以免影响流程执行速度
                await asyncio.sleep(0.01)

            # Get the executor for this node type
            executor = (
                self._registry.get(node_type)
                or self._registry.get(node_type.lower())
                or self._registry.get("*")
            )
            if executor is None:
                raise ExecutorNotFoundError(node_type)

            validation = executor.validate(node)
            if not validation.valid:
                error = ValueError(f"Node validation failed: {validation.errors}")
                result = executor.handle_error(error, node, context, {})
                result.duration_ms = (time.time() - start_time) * 1000

                context.set_node_output(node_id, NodeOutput(
                    status=result.status,
                    outputs=result.outputs,
                    timestamp=time.time()
                ))

                if self._event_emitter:
                    inputs_view = _build_inputs_view(node, result.inputs)
                    await self._event_emitter.emit(FlowEvent(
                        type=FlowEventType.NODE_END,
                        session_id=context.session_id,
                        data={
                            "node_id": node_id,
                            "success": result.is_success(),
                            "inputs": inputs_view,
                            "outputs": result.outputs,
                            "error": _format_error(result.error)
                        }
                    ))
                    await asyncio.sleep(0.01)

                return result
            
            # Get timeout from error handling config
            timeout = self._get_node_timeout(node)
            
            # Execute with optional timeout
            if timeout:
                try:
                    result = await asyncio.wait_for(
                        executor.execute(node, context),
                        timeout=timeout
                    )
                except asyncio.TimeoutError:
                    raise NodeTimeoutError(node_id, timeout)
            else:
                result = await executor.execute(node, context)
            
            # Calculate duration
            result.duration_ms = (time.time() - start_time) * 1000
            
            # Store output in context
            context.set_node_output(node_id, NodeOutput(
                status=result.status,
                outputs=result.outputs,
                timestamp=time.time()
            ))
            
            if self._event_emitter:
                inputs_view = _build_inputs_view(node, result.inputs)
                await self._event_emitter.emit(FlowEvent(
                    type=FlowEventType.NODE_END,
                    session_id=context.session_id,
                    data={
                        "node_id": node_id,
                        "success": result.is_success(),
                        "inputs": inputs_view,
                        "outputs": result.outputs,
                        "error": _format_error(result.error)
                    }
                ))
                # Yield control to event loop
                await asyncio.sleep(0.01)

            return result

        except LoopBreakSignal as e:
            out = {"_loopAction": getattr(e, "action", "break")}
            context.set_node_output(node_id, NodeOutput(
                status=ExecutionStatus.SUCCESS,
                outputs=out,
                timestamp=time.time()
            ))

            if self._event_emitter:
                await self._event_emitter.emit(FlowEvent(
                    type=FlowEventType.NODE_END,
                    session_id=context.session_id,
                    data={
                        "node_id": node_id,
                        "success": True,
                        "inputs": {},
                        "outputs": out,
                        "error": None
                    }
                ))
                await asyncio.sleep(0.01)

            raise

        except Exception as e:
            # Handle error
            result = NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                error=e,
                duration_ms=(time.time() - start_time) * 1000
            )
            
            # Store failed output
            context.set_node_output(node_id, NodeOutput(
                status=ExecutionStatus.FAILED,
                outputs={},
                timestamp=time.time()
            ))

            if self._event_emitter:
                await self._event_emitter.emit(FlowEvent(
                    type=FlowEventType.NODE_ERROR,
                    session_id=context.session_id,
                    data={
                        "node_id": node_id,
                        "error": _format_error(e)
                    }
                ))
            
            return result
            
        finally:
            context.record_node_end(node_id)

    def _get_node_timeout(self, node: 'Node') -> Optional[int]:
        """Get timeout configuration for a node"""
        error_handling = getattr(node, 'errorHandling', None)
        if error_handling:
            return getattr(error_handling, 'timeLimit', None)
        return None

    def _should_continue_on_error(
        self,
        node_id: str,
        context: ExecutionContext
    ) -> bool:
        """
        Determine if execution should continue after a node error.
        
        Args:
            node_id: The failed node ID
            context: Execution context
            
        Returns:
            True if execution should continue
        """
        node = context.graph.nodes.get(node_id)
        if not node:
            return False
        
        error_handling = getattr(node, 'errorHandling', None)
        if not error_handling:
            return False
        
        handling_type = getattr(error_handling, 'exceptionHandling', 'break')
        
        # Continue on custom return or error flow
        return handling_type in ['customReturn', 'excuteErrorWay']

    def _collect_final_outputs(self, context: ExecutionContext) -> Dict[str, Any]:
        """
        Collect final outputs from end nodes.
        
        Args:
            context: Execution context
            
        Returns:
            Dict of final output values
        """
        outputs = {}
        
        # Get outputs from end nodes
        for end_node_id in context.graph.end_nodes:
            node_output = context.get_node_output(end_node_id)
            if node_output:
                # Merge outputs, excluding internal keys
                for key, value in node_output.outputs.items():
                    if not key.startswith('_'):
                        outputs[key] = value
        
        return outputs

    async def resume(self, context: ExecutionContext) -> FlowResult:
        """
        Resume execution from a paused state.
        
        Args:
            context: Execution context (restored from saved state)
            
        Returns:
            FlowResult
        """
        context.status = FlowStatus.RUNNING
        return await self.execute(context)

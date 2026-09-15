# Block Flow Engine - Main Entry Point
import asyncio
import uuid
import time
from typing import Dict, Any, Optional, Callable, TYPE_CHECKING

from .flow.core.parser import FlowParser
from .flow.core.scheduler import FlowScheduler
from .flow.core.executor import FlowExecutor
from .flow.core.models import FlowResult, FlowStatus, FlowState
from .flow.context.execution_context import ExecutionContext
from .flow.executors.registry import NodeExecutorRegistry
from .flow.executors.base import BaseNodeExecutor
from .flow.state.manager import StateManager
from .flow.events.emitter import EventEmitter, FlowEventType, FlowEvent
from .flow.error.exceptions import SessionNotFoundError

if TYPE_CHECKING:
    from c_types.Flow import Flow


class BlockFlowEngine:
    """
    Block Flow Engine - Main entry point for executing workflows.
    
    This engine provides:
    - Synchronous and asynchronous flow execution
    - Pause, resume, and cancel operations
    - Event-based monitoring
    - Extensible node executor system
    """

    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the flow engine.
        
        Args:
            config: Optional configuration dictionary
        """
        self._config = config or {}
        
        # Initialize core components
        self._parser = FlowParser()
        self._scheduler = FlowScheduler()
        self._registry = NodeExecutorRegistry()
        self._state_manager = StateManager()
        self._event_emitter = EventEmitter()
        
        # Initialize the executor
        self._executor = FlowExecutor(
            registry=self._registry,
            scheduler=self._scheduler,
            event_emitter=self._event_emitter
        )
        
        # Register default executors
        self._registry.register_default_executors()
        
        # Active sessions
        self._sessions: Dict[str, ExecutionContext] = {}

    async def execute(
        self,
        flow: 'Flow',
        inputs: Dict[str, Any] = None
    ) -> FlowResult:
        """
        Execute a workflow synchronously (waits for completion).
        
        Args:
            flow: The flow definition to execute
            inputs: Input parameters for the flow
            
        Returns:
            FlowResult with execution outcome
        """
        session_id = self._create_session_id()
        
        try:
            # 1. Parse and validate flow
            graph = self._parser.parse(flow)
            
            validation = self._parser.validate(flow)
            if not validation.valid:
                return FlowResult(
                    session_id=session_id,
                    success=False,
                    outputs={},
                    error=f"Flow validation failed: {validation.errors}"
                )
            
            # 2. Create execution context
            context = ExecutionContext(
                session_id=session_id,
                flow=flow,
                graph=graph,
                inputs=inputs or {}
            )
            llm_provider = self._config.get("llm_provider") or self._config.get("llmProvider")
            if llm_provider is not None:
                context.set_resource("llm_provider", llm_provider)
            agent_provider = self._config.get("agent_provider") or self._config.get("agentProvider")
            if agent_provider is not None:
                context.set_resource("agent_provider", agent_provider)
            agent_tool_provider = (
                self._config.get("agent_tool_provider")
                or self._config.get("agentToolProvider")
                or self._config.get("tool_provider")
                or self._config.get("toolProvider")
                or self._config.get("skill_provider")
                or self._config.get("skillProvider")
            )
            if agent_tool_provider is not None:
                context.set_resource("agent_tool_provider", agent_tool_provider)
            knowledge_retrieval_provider = (
                self._config.get("knowledge_retrieval_provider")
                or self._config.get("knowledgeRetrievalProvider")
            )
            if knowledge_retrieval_provider is not None:
                context.set_resource("knowledge_retrieval_provider", knowledge_retrieval_provider)
            memory_provider = self._config.get("memory_provider") or self._config.get("memoryProvider")
            if memory_provider is not None:
                context.set_resource("memory_provider", memory_provider)
            self._sessions[session_id] = context
            
            # 3. Emit start event
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_START,
                session_id=session_id,
                timestamp=time.time(),
                data={"flow_id": flow.id if hasattr(flow, 'id') else None}
            ))
            
            # 4. Execute flow
            result = await self._executor.execute(context)
            
            # 5. Emit end event
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_END,
                session_id=session_id,
                timestamp=time.time(),
                data={"success": result.success, "error": result.error, "outputs": result.outputs}
            ))
            
            return result
            
        except Exception as e:
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_ERROR,
                session_id=session_id,
                timestamp=time.time(),
                data={"error": str(e)}
            ))
            return FlowResult(
                session_id=session_id,
                success=False,
                outputs={},
                error=str(e)
            )
        finally:
            self._sessions.pop(session_id, None)

    async def execute_async(
        self,
        flow: 'Flow',
        inputs: Dict[str, Any] = None
    ) -> str:
        """
        Execute a workflow asynchronously (returns immediately).
        
        Args:
            flow: The flow definition to execute
            inputs: Input parameters for the flow
            
        Returns:
            Session ID for status tracking
        """
        session_id = self._create_session_id()
        
        # Start execution in background
        asyncio.create_task(
            self._execute_background(session_id, flow, inputs)
        )
        
        return session_id

    async def _execute_background(
        self,
        session_id: str,
        flow: 'Flow',
        inputs: Dict[str, Any]
    ) -> None:
        """Background execution for async mode"""
        result = await self.execute(flow, inputs)
        await self._state_manager.save_result(session_id, result)

    async def pause(self, session_id: str) -> bool:
        """
        Pause a running flow execution.
        
        Args:
            session_id: The session to pause
            
        Returns:
            True if successfully paused
        """
        context = self._sessions.get(session_id)
        if context and context.status == FlowStatus.RUNNING:
            context.status = FlowStatus.PAUSED
            await self._state_manager.save_checkpoint(context)
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_PAUSE,
                session_id=session_id,
                timestamp=time.time()
            ))
            return True
        return False

    async def resume(self, session_id: str) -> FlowResult:
        """
        Resume a paused flow execution.
        
        Args:
            session_id: The session to resume
            
        Returns:
            FlowResult when execution completes
            
        Raises:
            SessionNotFoundError: If session not found
        """
        context = self._sessions.get(session_id)
        if context:
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_RESUME,
                session_id=session_id,
                timestamp=time.time()
            ))
            return await self._executor.resume(context)
        raise SessionNotFoundError(session_id)

    async def cancel(self, session_id: str) -> bool:
        """
        Cancel a running or paused flow execution.
        
        Args:
            session_id: The session to cancel
            
        Returns:
            True if successfully cancelled
        """
        context = self._sessions.get(session_id)
        if context:
            context.status = FlowStatus.CANCELLED
            await self._event_emitter.emit(FlowEvent(
                type=FlowEventType.FLOW_CANCEL,
                session_id=session_id,
                timestamp=time.time()
            ))
            return True
        return False

    async def get_status(self, session_id: str) -> Optional[FlowState]:
        """
        Get the current status of a flow execution.
        
        Args:
            session_id: The session to check
            
        Returns:
            FlowState or None if not found
        """
        context = self._sessions.get(session_id)
        if context:
            return context.to_state()
        return await self._state_manager.load(session_id)

    def on_event(
        self,
        event_type: FlowEventType,
        callback: Callable[[FlowEvent], Any]
    ) -> None:
        """
        Register an event listener.
        
        Args:
            event_type: Type of event to listen for
            callback: Function to call when event occurs
        """
        self._event_emitter.on(event_type, callback)

    def register_executor(self, executor: BaseNodeExecutor) -> None:
        """
        Register a custom node executor.
        
        Args:
            executor: The executor instance to register
        """
        self._registry.register(executor)

    def _create_session_id(self) -> str:
        """Create a unique session ID"""
        return str(uuid.uuid4())

# Event emitter for flow execution events
import asyncio
import logging
import time
from typing import Dict, List, Callable, Any, Optional
from dataclasses import dataclass, field
from enum import Enum


class FlowEventType(Enum):
    """Types of flow execution events"""
    # Flow lifecycle events
    FLOW_START = "flow:start"
    FLOW_END = "flow:end"
    FLOW_ERROR = "flow:error"
    FLOW_PAUSE = "flow:pause"
    FLOW_RESUME = "flow:resume"
    FLOW_CANCEL = "flow:cancel"

    # Node lifecycle events
    NODE_START = "node:start"
    NODE_END = "node:end"
    NODE_ERROR = "node:error"
    NODE_SKIP = "node:skip"
    NODE_RETRY = "node:retry"

    # Variable events
    VAR_SET = "var:set"
    VAR_GET = "var:get"


@dataclass
class FlowEvent:
    """Flow execution event"""
    type: FlowEventType
    session_id: str
    timestamp: float = field(default_factory=time.time)
    data: Dict[str, Any] = field(default_factory=dict)


class EventEmitter:
    """
    Event emitter for flow execution events.
    
    Allows external listeners to subscribe to flow execution events
    for monitoring, logging, or custom handling.
    """

    def __init__(self):
        self._listeners: Dict[FlowEventType, List[Callable[[FlowEvent], Any]]] = {}
        self._logger = logging.getLogger(__name__)

    def on(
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
        if event_type not in self._listeners:
            self._listeners[event_type] = []
        self._listeners[event_type].append(callback)

    def off(
        self,
        event_type: FlowEventType,
        callback: Callable[[FlowEvent], Any]
    ) -> None:
        """
        Remove an event listener.
        
        Args:
            event_type: Type of event
            callback: The callback to remove
        """
        if event_type in self._listeners:
            try:
                self._listeners[event_type].remove(callback)
            except ValueError:
                pass

    def once(
        self,
        event_type: FlowEventType,
        callback: Callable[[FlowEvent], Any]
    ) -> None:
        """
        Register a one-time event listener.
        
        Args:
            event_type: Type of event to listen for
            callback: Function to call when event occurs (once)
        """
        def wrapper(event: FlowEvent):
            self.off(event_type, wrapper)
            return callback(event)
        
        self.on(event_type, wrapper)

    async def emit(self, event: FlowEvent) -> None:
        """
        Emit an event to all registered listeners.
        
        Args:
            event: The event to emit
        """
        listeners = self._listeners.get(event.type, [])
        
        for listener in listeners:
            try:
                if asyncio.iscoroutinefunction(listener):
                    await listener(event)
                else:
                    listener(event)
            except Exception as e:
                # Log error but don't interrupt other listeners
                self._logger.error(f"Event listener error: {e}")

    def emit_sync(self, event: FlowEvent) -> None:
        """
        Synchronously emit an event (for sync contexts).
        
        Args:
            event: The event to emit
        """
        listeners = self._listeners.get(event.type, [])
        
        for listener in listeners:
            try:
                if asyncio.iscoroutinefunction(listener):
                    # Can't await in sync context, log warning
                    self._logger.warning(
                        f"Async listener skipped in sync emit: {listener}"
                    )
                else:
                    listener(event)
            except Exception as e:
                self._logger.error(f"Event listener error: {e}")

    def clear(self, event_type: Optional[FlowEventType] = None) -> None:
        """
        Clear event listeners.
        
        Args:
            event_type: Specific event type to clear, or None for all
        """
        if event_type:
            self._listeners.pop(event_type, None)
        else:
            self._listeners.clear()

    def listeners_count(self, event_type: FlowEventType) -> int:
        """Get the number of listeners for an event type"""
        return len(self._listeners.get(event_type, []))

    # Convenience methods for emitting common events
    async def emit_flow_start(
        self,
        session_id: str,
        flow_id: str,
        **extra_data
    ) -> None:
        """Emit flow start event"""
        await self.emit(FlowEvent(
            type=FlowEventType.FLOW_START,
            session_id=session_id,
            data={"flow_id": flow_id, **extra_data}
        ))

    async def emit_flow_end(
        self,
        session_id: str,
        success: bool,
        **extra_data
    ) -> None:
        """Emit flow end event"""
        await self.emit(FlowEvent(
            type=FlowEventType.FLOW_END,
            session_id=session_id,
            data={"success": success, **extra_data}
        ))

    async def emit_flow_error(
        self,
        session_id: str,
        error: str,
        **extra_data
    ) -> None:
        """Emit flow error event"""
        await self.emit(FlowEvent(
            type=FlowEventType.FLOW_ERROR,
            session_id=session_id,
            data={"error": error, **extra_data}
        ))

    async def emit_node_start(
        self,
        session_id: str,
        node_id: str,
        node_type: str,
        **extra_data
    ) -> None:
        """Emit node start event"""
        await self.emit(FlowEvent(
            type=FlowEventType.NODE_START,
            session_id=session_id,
            data={"node_id": node_id, "node_type": node_type, **extra_data}
        ))

    async def emit_node_end(
        self,
        session_id: str,
        node_id: str,
        success: bool,
        **extra_data
    ) -> None:
        """Emit node end event"""
        await self.emit(FlowEvent(
            type=FlowEventType.NODE_END,
            session_id=session_id,
            data={"node_id": node_id, "success": success, **extra_data}
        ))

    async def emit_node_error(
        self,
        session_id: str,
        node_id: str,
        error: str,
        **extra_data
    ) -> None:
        """Emit node error event"""
        await self.emit(FlowEvent(
            type=FlowEventType.NODE_ERROR,
            session_id=session_id,
            data={"node_id": node_id, "error": error, **extra_data}
        ))

# State manager for flow execution persistence
from abc import ABC, abstractmethod
from typing import Dict, Optional, Any
import json
import os

from ..core.models import FlowState, FlowResult, FlowStatus


class StateStorage(ABC):
    """Abstract base class for state storage"""

    @abstractmethod
    async def save(self, state: FlowState) -> None:
        """Save flow state"""
        pass

    @abstractmethod
    async def load(self, session_id: str) -> Optional[FlowState]:
        """Load flow state"""
        pass

    @abstractmethod
    async def delete(self, session_id: str) -> None:
        """Delete flow state"""
        pass


class MemoryStateStorage(StateStorage):
    """In-memory state storage (for testing/development)"""

    def __init__(self):
        self._states: Dict[str, FlowState] = {}
        self._results: Dict[str, FlowResult] = {}

    async def save(self, state: FlowState) -> None:
        self._states[state.session_id] = state

    async def load(self, session_id: str) -> Optional[FlowState]:
        return self._states.get(session_id)

    async def delete(self, session_id: str) -> None:
        self._states.pop(session_id, None)
        self._results.pop(session_id, None)

    async def save_result(self, session_id: str, result: FlowResult) -> None:
        self._results[session_id] = result

    async def get_result(self, session_id: str) -> Optional[FlowResult]:
        return self._results.get(session_id)


class FileStateStorage(StateStorage):
    """File-based state storage"""

    def __init__(self, storage_path: str):
        self._path = storage_path
        os.makedirs(storage_path, exist_ok=True)

    def _get_state_path(self, session_id: str) -> str:
        return os.path.join(self._path, f"{session_id}.state.json")

    def _get_result_path(self, session_id: str) -> str:
        return os.path.join(self._path, f"{session_id}.result.json")

    async def save(self, state: FlowState) -> None:
        path = self._get_state_path(state.session_id)
        data = {
            "session_id": state.session_id,
            "flow_id": state.flow_id,
            "status": state.status.value,
            "start_time": state.start_time,
            "end_time": state.end_time,
            "current_node_id": state.current_node_id,
            "variables": state.variables,
            "execution_path": state.execution_path
        }
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    async def load(self, session_id: str) -> Optional[FlowState]:
        path = self._get_state_path(session_id)
        if not os.path.exists(path):
            return None
        
        with open(path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        return FlowState(
            session_id=data["session_id"],
            flow_id=data["flow_id"],
            status=FlowStatus(data["status"]),
            start_time=data["start_time"],
            end_time=data.get("end_time"),
            current_node_id=data.get("current_node_id"),
            variables=data.get("variables", {}),
            execution_path=data.get("execution_path", [])
        )

    async def delete(self, session_id: str) -> None:
        for path in [self._get_state_path(session_id), 
                     self._get_result_path(session_id)]:
            if os.path.exists(path):
                os.remove(path)


class StateManager:
    """
    Manages flow execution state persistence.
    
    Provides checkpoint saving and state restoration for
    pausing and resuming flow execution.
    """

    def __init__(self, storage: StateStorage = None):
        self._storage = storage or MemoryStateStorage()

    async def save_checkpoint(self, context: Any) -> None:
        """
        Save a checkpoint of the current execution state.
        
        Args:
            context: ExecutionContext to save
        """
        state = context.to_state()
        await self._storage.save(state)

    async def load(self, session_id: str) -> Optional[FlowState]:
        """
        Load execution state.
        
        Args:
            session_id: Session to load
            
        Returns:
            FlowState or None if not found
        """
        return await self._storage.load(session_id)

    async def delete(self, session_id: str) -> None:
        """
        Delete saved state.
        
        Args:
            session_id: Session to delete
        """
        await self._storage.delete(session_id)

    async def save_result(self, session_id: str, result: FlowResult) -> None:
        """
        Save execution result.
        
        Args:
            session_id: Session ID
            result: Execution result to save
        """
        if isinstance(self._storage, MemoryStateStorage):
            await self._storage.save_result(session_id, result)

    async def get_result(self, session_id: str) -> Optional[FlowResult]:
        """
        Get saved execution result.
        
        Args:
            session_id: Session ID
            
        Returns:
            FlowResult or None
        """
        if isinstance(self._storage, MemoryStateStorage):
            return await self._storage.get_result(session_id)
        return None

    async def get_status(self, session_id: str) -> Optional[FlowStatus]:
        """
        Get execution status.
        
        Args:
            session_id: Session ID
            
        Returns:
            FlowStatus or None
        """
        state = await self.load(session_id)
        return state.status if state else None

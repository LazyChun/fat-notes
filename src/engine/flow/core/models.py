# Core data models for flow engine
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional
from enum import Enum


class ExecutionStatus(Enum):
    """Node execution status"""
    PENDING = "pending"
    RUNNING = "running"
    SUCCESS = "success"
    FAILED = "failed"
    SKIPPED = "skipped"
    TIMEOUT = "timeout"
    CANCELLED = "cancelled"


class FlowStatus(Enum):
    """Flow execution status"""
    PENDING = "pending"
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ErrorAction(Enum):
    """Error handling action"""
    RETRY = "retry"
    SKIP = "skip"
    ABORT = "abort"
    CUSTOM_RETURN = "custom"
    ERROR_FLOW = "error_flow"


@dataclass
class ValidationResult:
    """Validation result for flow or node"""
    valid: bool
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


@dataclass
class NodeExecutionResult:
    """Result of a single node execution"""
    status: ExecutionStatus
    outputs: Dict[str, Any] = field(default_factory=dict)
    inputs: Dict[str, Any] = field(default_factory=dict)
    error: Optional[Exception] = None
    duration_ms: float = 0
    logs: List[str] = field(default_factory=list)

    def is_success(self) -> bool:
        return self.status == ExecutionStatus.SUCCESS


@dataclass
class FlowResult:
    """Result of flow execution"""
    session_id: str
    success: bool
    outputs: Dict[str, Any] = field(default_factory=dict)
    error: Optional[str] = None
    duration_ms: float = 0
    execution_path: List[str] = field(default_factory=list)


@dataclass
class NodeState:
    """State of a single node during execution"""
    node_id: str
    status: ExecutionStatus
    start_time: Optional[float] = None
    end_time: Optional[float] = None
    outputs: Dict[str, Any] = field(default_factory=dict)
    error: Optional[str] = None
    retry_count: int = 0


@dataclass
class FlowState:
    """State of flow execution"""
    session_id: str
    flow_id: str
    status: FlowStatus
    start_time: float
    end_time: Optional[float] = None
    current_node_id: Optional[str] = None
    node_states: Dict[str, NodeState] = field(default_factory=dict)
    variables: Dict[str, Any] = field(default_factory=dict)
    execution_path: List[str] = field(default_factory=list)


@dataclass
class ExecutionGraph:
    """Parsed execution graph from flow definition"""
    nodes: Dict[str, Any]  # node_id -> Node definition
    edges: Dict[str, List[str]]  # node_id -> list of successor node_ids
    reverse_edges: Dict[str, List[str]]  # node_id -> list of predecessor node_ids
    start_nodes: List[str]  # IDs of start nodes
    end_nodes: List[str]  # IDs of end nodes
    topological_order: List[str]  # Topologically sorted node IDs


@dataclass
class ScheduledNode:
    """Node scheduled for execution"""
    node_id: str
    node: Any  # Node definition
    dependencies_met: bool = True
    should_skip: bool = False


@dataclass 
class RetryPolicy:
    """Retry policy configuration"""
    max_attempts: int = 3
    delay_seconds: float = 1.0
    exponential_backoff: bool = True
    max_delay_seconds: float = 60.0

    def get_delay(self, attempt: int) -> float:
        """Calculate delay for the given attempt"""
        if self.exponential_backoff:
            delay = self.delay_seconds * (2 ** attempt)
            return min(delay, self.max_delay_seconds)
        return self.delay_seconds

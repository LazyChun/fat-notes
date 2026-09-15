# Flow engine custom exceptions

class FlowEngineError(Exception):
    """Base exception for flow engine errors"""
    pass


class FlowValidationError(FlowEngineError):
    """Raised when flow validation fails"""
    def __init__(self, message: str, errors: list = None):
        super().__init__(message)
        self.errors = errors or []


class NodeExecutionError(FlowEngineError):
    """Raised when a node execution fails"""
    def __init__(self, node_id: str, node_type: str, message: str, cause: Exception = None):
        super().__init__(f"Node {node_id} ({node_type}) failed: {message}")
        self.node_id = node_id
        self.node_type = node_type
        self.cause = cause


class NodeTimeoutError(FlowEngineError):
    """Raised when a node execution times out"""
    def __init__(self, node_id: str, timeout_seconds: int):
        super().__init__(f"Node {node_id} timed out after {timeout_seconds} seconds")
        self.node_id = node_id
        self.timeout_seconds = timeout_seconds


class VariableNotFoundError(FlowEngineError):
    """Raised when a referenced variable is not found"""
    def __init__(self, var_name: str, scope: str = None):
        scope_info = f" in scope {scope}" if scope else ""
        super().__init__(f"Variable '{var_name}' not found{scope_info}")
        self.var_name = var_name
        self.scope = scope


class ExecutorNotFoundError(FlowEngineError):
    """Raised when no executor is found for a node type"""
    def __init__(self, node_type: str):
        super().__init__(f"No executor registered for node type: {node_type}")
        self.node_type = node_type


class CycleDetectedError(FlowValidationError):
    """Raised when a cycle is detected in the flow graph"""
    def __init__(self, cycle_nodes: list = None):
        super().__init__("Cycle detected in flow graph", errors=cycle_nodes)
        self.cycle_nodes = cycle_nodes or []


class SessionNotFoundError(FlowEngineError):
    """Raised when a session is not found"""
    def __init__(self, session_id: str):
        super().__init__(f"Session '{session_id}' not found")
        self.session_id = session_id


class CodeExecutionError(NodeExecutionError):
    """Raised when code execution fails"""
    def __init__(self, node_id: str, code_type: str, message: str, cause: Exception = None):
        super().__init__(node_id, "code", message, cause)
        self.code_type = code_type


class LoopBreakSignal(Exception):
    def __init__(self, node_id: str = None, action: str = "break"):
        super().__init__(action)
        self.node_id = node_id
        self.action = action

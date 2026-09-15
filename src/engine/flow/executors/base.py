# Base node executor
import asyncio
import json
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, TYPE_CHECKING, List

from ..core.models import NodeExecutionResult, ValidationResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import Node


class BaseNodeExecutor(ABC):
    """
    Abstract base class for all node executors.
    Each node type should have a corresponding executor that inherits from this class.
    """

    @property
    @abstractmethod
    def node_type(self) -> str:
        """Return the node type this executor handles"""
        pass

    @abstractmethod
    async def execute(
        self,
        node: 'Node',
        context: ExecutionContext
    ) -> NodeExecutionResult:
        """
        Execute the node logic.
        
        Args:
            node: The node definition to execute
            context: The execution context
            
        Returns:
            NodeExecutionResult with status and outputs
        """
        pass

    def validate(self, node: 'Node') -> ValidationResult:
        """
        Validate the node configuration.
        Override in subclasses for specific validation logic.
        
        Args:
            node: The node to validate
            
        Returns:
            ValidationResult indicating if the node is valid
        """
        return ValidationResult(valid=True)

    def prepare_inputs(
        self,
        node: 'Node',
        context: ExecutionContext
    ) -> Dict[str, Any]:
        """
        Prepare input parameters by resolving variable references.
        
        Args:
            node: The node with input parameters
            context: The execution context
            
        Returns:
            Dictionary of resolved input parameter values
        """
        inputs: Dict[str, Any] = {}
        
        if not hasattr(node, 'inParams') or not node.inParams:
            return inputs
        
        for param in node.inParams:
            param_id = getattr(param, "id", None)
            param_name = getattr(param, "name", None)
            value = getattr(param, "value", None)
            var_ref = getattr(param, "varRef", None) if hasattr(param, "varRef") else None

            if var_ref is not None:
                resolved = context.resolve_var_ref(var_ref)
            elif value == "$[varRef]&":
                resolved = None
            else:
                resolved = context.resolve_value(value)

            if resolved is None and value is None and var_ref is None and param_name is not None:
                name_key = str(param_name).strip()
                if name_key and hasattr(node, name_key):
                    node_value = getattr(node, name_key, None)
                    if node_value is not None:
                        resolved = context.resolve_value(node_value)

            data_type = getattr(param, "dataType", None)
            if data_type in ("object", "arrObject", "array", "json") and isinstance(resolved, str):
                try:
                    resolved = json.loads(resolved)
                except Exception:
                    pass

            if param_id:
                inputs[param_id] = resolved

            if param_name is not None:
                name_key = str(param_name).strip()
                if name_key and name_key not in inputs:
                    inputs[name_key] = resolved
        
        return inputs

    def build_outputs(
        self,
        node: 'Node',
        result: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Build output parameters from execution result.
        
        Args:
            node: The node with output parameter definitions
            result: The raw execution result
            
        Returns:
            Dictionary of output parameter values
        """
        outputs: Dict[str, Any] = {}
        
        if not hasattr(node, 'outParams') or not node.outParams:
            # If no outParams defined, return all results
            return result
        
        for param in node.outParams:
            param_id = param.id
            param_name = getattr(param, "name", None)
            out_key = str(param_name).strip() if param_name is not None and str(param_name).strip() else str(param_id)
            
            # Check for nested field extraction
            if hasattr(param, 'fieldKey') and param.fieldKey and hasattr(param, 'path') and param.path:
                path = param.path
                try:
                    is_identity_path = len(path) == 1 and str(path[0]) == str(param_id)
                except Exception:
                    is_identity_path = False

                if not is_identity_path:
                    value = self._extract_nested_field(result, path, param.fieldKey)
                    outputs[out_key] = value
                    continue

            if param_id in result:
                outputs[out_key] = result[param_id]
                continue

            if out_key in result:
                outputs[out_key] = result[out_key]
                continue

            field_key = getattr(param, "fieldKey", None)
            if field_key and str(field_key) in result:
                outputs[out_key] = result[str(field_key)]
                continue
        
        return outputs

    def _extract_nested_field(
        self,
        data: Any,
        path: list,
        field_key: str
    ) -> Any:
        """
        Extract a nested field from data using path and field_key.
        
        Args:
            data: The source data
            path: List of path segments to traverse
            field_key: The final field key to extract
            
        Returns:
            The extracted value or None
        """
        current = data
        
        # Navigate through the path
        for segment in path:
            if current is None:
                return None
            if isinstance(current, dict):
                current = current.get(segment)
            elif isinstance(current, list) and segment.isdigit():
                idx = int(segment)
                current = current[idx] if idx < len(current) else None
            else:
                return None
        
        # Extract the final field
        if current is None:
            return None
        if isinstance(current, dict):
            return current.get(field_key)
        
        return None

    def handle_error(
        self,
        error: Exception,
        node: 'Node',
        context: ExecutionContext,
        inputs: Dict[str, Any] = None
    ) -> NodeExecutionResult:
        """
        Handle execution errors based on node's error handling configuration.
        
        Args:
            error: The exception that occurred
            node: The node that failed
            context: The execution context
            inputs: The input parameters (optional)
            
        Returns:
            NodeExecutionResult based on error handling config
        """
        # Check if node has error handling config
        error_handling = getattr(node, 'errorHandling', None)
        inputs = inputs or {}
        
        if error_handling is None:
            # No error handling - return failed result
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                inputs=inputs,
                error=error
            )

        handling_type = getattr(error_handling, 'exceptionHandling', 'break')
        
        if handling_type == "customReturn":
            # Return custom content
            import json
            custom_content = getattr(error_handling, 'customReturnContent', '{}')
            try:
                outputs = json.loads(custom_content) if custom_content else {}
            except json.JSONDecodeError:
                outputs = {"error": str(custom_content)}
            
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
                error=error
            )
        elif handling_type == "excuteErrorWay":
            # Execute error flow - mark for special handling
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={"_execute_error_flow": True},
                inputs=inputs,
                error=error
            )
        else:
            # "break" - abort execution
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                inputs=inputs,
                error=error
            )

    def _run_local_script_sync(
        self,
        script: str,
        func: str,
        args: Optional[List[Any]] = None,
        kwargs: Optional[Dict[str, Any]] = None,
    ) -> Any:
        from services.localPkgsService.localPkgsService import resident_process

        resp = resident_process.execute_sync(script, func, args=args or [], kwargs=kwargs or {})
        if isinstance(resp, dict) and resp.get("status") == "success":
            return resp.get("result")
        if isinstance(resp, dict) and resp.get("error"):
            raise RuntimeError(str(resp.get("error")))
        raise RuntimeError("local script execution failed")

    async def _run_local_script(
        self,
        script: str,
        func: str,
        args: Optional[List[Any]] = None,
        kwargs: Optional[Dict[str, Any]] = None,
    ) -> Any:
        return await asyncio.to_thread(self._run_local_script_sync, script, func, args, kwargs)

# Start node executor
import time
from typing import TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext, NodeOutput
from ..context.scope import Scope

if TYPE_CHECKING:
    from c_types.Flow import StartNode


class StartExecutor(BaseNodeExecutor):
    """
    Executor for start nodes.
    
    The start node is the entry point of a workflow. It:
    - Sets up flow input variables from inParams
    - Initializes execution context
    - Passes initial data to subsequent nodes via outParams
    """

    @property
    def node_type(self) -> str:
        return "start"

    async def execute(
        self,
        node: 'StartNode',
        context: ExecutionContext
    ) -> NodeExecutionResult:
        """
        Execute the start node.
        
        1. Parse inParams and get flow input values
        2. Set input values into ExecutionContext as FLOW scope variables
        3. Build outParams output
        4. Return execution result
        
        Args:
            node: The start node to execute
            context: The execution context
            
        Returns:
            NodeExecutionResult with initialized outputs
        """
        try:
            # 1. Parse inParams and set flow variables
            for param in (node.inParams or []):
                param_id = param.id
                
                # Get value from context inputs, or use default from param
                if param_id in context.inputs:
                    value = context.inputs[param_id]
                elif param.name and param.name in context.inputs:
                    value = context.inputs[param.name]
                elif hasattr(param, 'value') and param.value:
                    # Check for varRef marker
                    if param.value == "$[varRef]&":
                        if hasattr(param, 'varRef') and param.varRef:
                            # Handle varRef
                            var_ref = param.varRef
                            ref_param_id = getattr(var_ref, 'paramId', None)
                            
                            # Prioritize looking up in context.inputs for linkage/flow refs
                            if ref_param_id and ref_param_id in context.inputs:
                                value = context.inputs[ref_param_id]
                            else:
                                # Fallback to standard resolution
                                value = context.resolve_var_ref(var_ref)
                        else:
                            value = None
                    else:
                        # Use default value (resolve any references)
                        value = context.resolve_value(param.value)
                else:
                    value = None
                
                # Set in FLOW scope
                context.set_variable(param_id, value, Scope.FLOW)
            
            # 2. Build outputs
            outputs = {
                "started": True,
                "timestamp": time.time()
            }
            
            inputs = {}
            
            # For Start node, inParams are the flow inputs, so they are effectively outputs of this node
            for param in (node.inParams or []):
                param_id = param.id
                value = context.get_variable(param_id)
                key = param.name or param_id
                outputs[key] = value
                inputs[key] = value

            # Also include any outParams if they exist (though usually empty for Start nodes)
            for param in (node.outParams or []):
                param_id = param.id
                # Get the value from context
                value = context.get_variable(param_id)
                key = param.name or param_id
                outputs[key] = value
                inputs[key] = value
            
            # 2.5 Store node output
            context.set_node_output(node.id, NodeOutput(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs
            ))
            
            # 3. Return success result
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
                logs=[f"Start node executed with {len(outputs)} outputs"]
            )
            
        except Exception as e:
            return self.handle_error(e, node, context)

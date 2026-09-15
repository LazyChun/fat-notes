# Flow scheduler - determines node execution order
import time
from typing import List, Optional, TYPE_CHECKING
from enum import Enum

from .models import ExecutionGraph, ScheduledNode, ExecutionStatus
from ..context.execution_context import ExecutionContext, NodeOutput
from ..context.scope import Scope

if TYPE_CHECKING:
    from c_types.Flow import Node, IfNode, LoopNode


class ScheduleStrategy(Enum):
    """Execution scheduling strategy"""
    SEQUENTIAL = "sequential"  # Execute one node at a time
    PARALLEL = "parallel"      # Execute independent nodes in parallel
    CONDITIONAL = "conditional"  # Conditional branch execution


class LoopAction(Enum):
    """Action for loop node"""
    CONTINUE = "continue"  # Continue with next iteration
    BREAK = "break"        # Exit the loop
    SKIP = "skip"          # Skip current iteration


class FlowScheduler:
    """
    Scheduler for determining node execution order.
    
    Responsibilities:
    - Determine which nodes can be executed next
    - Identify nodes that can run in parallel
    - Handle conditional branches
    - Manage loop control flow
    """

    def get_next_nodes(
        self,
        graph: ExecutionGraph,
        context: ExecutionContext
    ) -> List[ScheduledNode]:
        """
        Get the next batch of nodes that can be executed.
        
        A node can be executed if all its predecessors have completed.
        Multiple nodes can be returned if they can run in parallel.
        
        Args:
            graph: The execution graph
            context: The execution context
            
        Returns:
            List of ScheduledNode objects ready for execution
        """
        ready_nodes = []

        for node_id in graph.topological_order:
            # Skip already completed nodes
            if context.is_node_completed(node_id):
                continue
            
            # Check if all predecessors are complete
            if self.can_execute(node_id, context):
                node = graph.nodes[node_id]
                
                # Check if this node should be skipped
                should_skip = self._should_skip_node(node_id, graph, context)
                if should_skip:
                    context.set_node_output(node_id, NodeOutput(
                        status=ExecutionStatus.SKIPPED,
                        outputs={},
                        timestamp=time.time()
                    ))
                    continue
                
                ready_nodes.append(ScheduledNode(
                    node_id=node_id,
                    node=node,
                    dependencies_met=True,
                    should_skip=should_skip
                ))
        
        return ready_nodes

    def _should_skip_node(
        self,
        node_id: str,
        graph: ExecutionGraph,
        context: ExecutionContext
    ) -> bool:
        """
        Check if a node should be skipped based on predecessor results.
        """
        predecessors = graph.reverse_edges.get(node_id, [])
        if not predecessors:
            return False
            
        for pred_id in predecessors:
            # 1. Check if predecessor was skipped
            pred_output = context.get_node_output(pred_id)
            if pred_output and pred_output.status == ExecutionStatus.SKIPPED:
                return True
                
            # 2. Check if predecessor selected this node (for conditional nodes)
            selected_successors = self.get_successors(pred_id, graph, context)
            if node_id not in selected_successors:
                return True
                
        return False

    def can_execute(
        self,
        node_id: str,
        context: ExecutionContext
    ) -> bool:
        """
        Check if a node can be executed.
        
        A node can execute if:
        - It hasn't been executed yet
        - All its predecessors have completed successfully
        
        Args:
            node_id: The node to check
            context: The execution context
            
        Returns:
            True if the node can be executed
        """
        # Check if already completed
        if context.is_node_completed(node_id):
            return False
        
        # Check if all predecessors are complete
        is_complete = context.are_predecessors_complete(node_id)
        
        if not is_complete:
            # Debug logging for end nodes
            node = context.graph.nodes.get(node_id)
            if node and str(getattr(node, 'type', '')).strip().lower() == 'end':
                preds = context.graph.reverse_edges.get(node_id, [])
                uncompleted = [p for p in preds if not context.is_node_completed(p)]
                print(f"DEBUG: End node {node_id} waiting for predecessors: {uncompleted}")
        
        return is_complete

    def get_successors(
        self,
        node_id: str,
        graph: ExecutionGraph,
        context: ExecutionContext
    ) -> List[str]:
        """
        Get successor nodes that should be executed after this node.
        
        For normal nodes, returns all successors.
        For conditional nodes, returns only the appropriate branch.
        
        Args:
            node_id: The completed node
            graph: The execution graph
            context: The execution context
            
        Returns:
            List of successor node IDs to execute
        """
        node = graph.nodes.get(node_id)
        if not node:
            return []
        
        successors = graph.edges.get(node_id, [])
        
        # Handle conditional nodes
        # Use _normalize_node_type to safely check node type
        node_type = str(getattr(node, 'type', '') or '').strip().lower()
        if node_type == "if":
            return self._get_conditional_successors(node, successors, context)
        
        return successors

    def _get_obj_value(self, obj: object, key: str, default: object = None) -> object:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _get_conditional_successors(
        self,
        if_node: 'IfNode',
        successors: List[str],
        context: ExecutionContext
    ) -> List[str]:
        """
        Get successors for a conditional (if) node based on condition result.
        
        The if node's output should contain 'branch' indicating which path to take.
        
        Args:
            if_node: The if node
            successors: All successor node IDs
            context: The execution context
            
        Returns:
            List of successor node IDs for the chosen branch
        """
        # Get the condition result from node output
        node_output = context.get_node_output(if_node.id)
        if not node_output:
            return successors  # Default to all if no output

        branch_key = node_output.outputs.get("branchKey")
        if isinstance(branch_key, str) and branch_key:
            flow = getattr(context, "flow", None)
            lines = self._get_obj_value(flow, "lines", None) or []
            dots = self._get_obj_value(if_node, "dots", None) or []
            branch_key_norm = branch_key.strip()

            dot_ids: List[str] = []
            for d in dots:
                ref_type = str(self._get_obj_value(d, "refType", "") or "").strip().lower()
                ref_id = self._get_obj_value(d, "refId", None)
                if ref_type != "ifcondition":
                    continue
                if isinstance(ref_id, str) and ref_id.strip() == branch_key_norm:
                    dot_id = self._get_obj_value(d, "id", None)
                    if isinstance(dot_id, str) and dot_id and dot_id not in dot_ids:
                        dot_ids.append(dot_id)

            chosen: List[str] = []
            for line in lines:
                if self._get_obj_value(line, "fromNodeId", None) != if_node.id:
                    continue

                from_dot_id = self._get_obj_value(line, "fromDotId", None)
                from_dot_id_str = from_dot_id.strip() if isinstance(from_dot_id, str) else None
                if dot_ids:
                    if from_dot_id_str not in dot_ids and from_dot_id_str != branch_key_norm:
                        continue
                else:
                    if from_dot_id_str != branch_key_norm:
                        continue

                to_id = self._get_obj_value(line, "toNodeId", None)
                if isinstance(to_id, str) and to_id and to_id not in chosen:
                    chosen.append(to_id)

            if chosen:
                return chosen

        branch = node_output.outputs.get("branch", "true")

        if len(successors) == 2:
            if branch == "true" or branch is True:
                return [successors[0]]
            return [successors[1]]

        return successors

    def handle_branch(
        self,
        if_node: 'IfNode',
        branch_result: bool,
        context: ExecutionContext,
        graph: ExecutionGraph
    ) -> List[str]:
        """
        Handle conditional branch, returning nodes to execute.
        
        Args:
            if_node: The if node
            branch_result: The result of condition evaluation
            context: The execution context
            graph: The execution graph
            
        Returns:
            List of node IDs to execute for this branch
        """
        successors = graph.edges.get(if_node.id, [])
        
        # Store branch result
        context.set_variable(f"{if_node.id}.branch", branch_result, Scope.FLOW)
        
        return self._get_conditional_successors(if_node, successors, context)

    def handle_loop(
        self,
        loop_node: 'LoopNode',
        context: ExecutionContext
    ) -> LoopAction:
        """
        Handle loop node, determining loop action.
        
        Args:
            loop_node: The loop node
            context: The execution context
            
        Returns:
            LoopAction indicating what to do next
        """
        # Get current loop state
        loop_index = context.get_variable(f"{loop_node.id}.$index") or 0
        
        # Check loop type and limits
        loop_times_type = getattr(loop_node, 'loopTimesType', 'noLimit')
        loop_times = getattr(loop_node, 'loopTimes', 0)
        
        # Check if we've reached the limit
        if loop_times_type == 'custom' and loop_index >= loop_times:
            return LoopAction.BREAK
        
        # Check break conditions
        if self._check_loop_break_conditions(loop_node, context):
            return LoopAction.BREAK
        
        # Check continue conditions (skip this iteration)
        if self._check_loop_continue_conditions(loop_node, context):
            return LoopAction.SKIP
        
        return LoopAction.CONTINUE

    def _check_loop_break_conditions(
        self,
        loop_node: 'LoopNode',
        context: ExecutionContext
    ) -> bool:
        """Check if loop break conditions are met"""
        break_conditions = getattr(loop_node, 'breakConditions', None)
        if not break_conditions:
            return False
        
        logic_op = getattr(loop_node, 'breakConditionsLogicOperation', 'and')
        return self._evaluate_conditions(break_conditions, logic_op, context)

    def _check_loop_continue_conditions(
        self,
        loop_node: 'LoopNode',
        context: ExecutionContext
    ) -> bool:
        """Check if loop continue (skip) conditions are met"""
        continue_conditions = getattr(loop_node, 'continueConditions', None)
        if not continue_conditions:
            return False
        
        logic_op = getattr(loop_node, 'continueConditionsLogicOperation', 'and')
        return self._evaluate_conditions(continue_conditions, logic_op, context)

    def _evaluate_conditions(
        self,
        conditions: list,
        logic_op: str,
        context: ExecutionContext
    ) -> bool:
        """
        Evaluate a list of conditions.
        
        Args:
            conditions: List of condition objects
            logic_op: Logic operation ('and' or 'or')
            context: Execution context
            
        Returns:
            Result of condition evaluation
        """
        if not conditions:
            return False
        
        results = []
        for condition in conditions:
            items = getattr(condition, 'items', [])
            item_logic = getattr(condition, 'logicOperation', 'and')
            
            item_results = []
            for item in items:
                value = context.resolve_value(getattr(item, 'value', None))
                compare_value = context.resolve_value(getattr(item, 'compareValue', None))
                operation = getattr(item, 'operation', 'equal')
                
                item_results.append(self._compare(value, compare_value, operation))
            
            if item_logic == 'and':
                results.append(all(item_results) if item_results else False)
            else:
                results.append(any(item_results) if item_results else False)
        
        if logic_op == 'and':
            return all(results) if results else False
        else:
            return any(results) if results else False

    def _compare(self, value, compare_value, operation: str) -> bool:
        """Perform comparison operation"""
        try:
            ops = {
                "equal": lambda a, b: a == b,
                "notEqual": lambda a, b: a != b,
                "greater": lambda a, b: a > b,
                "less": lambda a, b: a < b,
                "greaterOrEqual": lambda a, b: a >= b,
                "lessOrEqual": lambda a, b: a <= b,
                "contain": lambda a, b: str(b) in str(a) if a and b else False,
                "notContain": lambda a, b: str(b) not in str(a) if a else True,
            }
            return ops.get(operation, lambda a, b: False)(value, compare_value)
        except Exception:
            return False

    def get_parallel_groups(
        self,
        nodes: List[ScheduledNode],
        graph: ExecutionGraph
    ) -> List[List[ScheduledNode]]:
        """
        Group nodes that can be executed in parallel.
        
        Nodes can run in parallel if they don't depend on each other.
        
        Args:
            nodes: List of nodes ready for execution
            graph: The execution graph
            
        Returns:
            List of groups, where each group can run in parallel
        """
        if not nodes:
            return []
        
        # Simple approach: all ready nodes can run in parallel
        # since they have no dependencies on each other
        return [nodes]

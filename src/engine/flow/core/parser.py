# Flow parser - parses flow definition to execution graph
from typing import Dict, List, Any, Optional, Set, TYPE_CHECKING
from collections import defaultdict

from .models import ExecutionGraph, ValidationResult
from ..error.exceptions import FlowValidationError, CycleDetectedError

if TYPE_CHECKING:
    from c_types.Flow import Flow, Node, Line


class FlowParser:
    """
    Parses flow definitions into executable graphs.
    
    Responsibilities:
    - Parse Flow JSON to internal DAG structure
    - Validate flow integrity (no cycles, connectivity, required nodes)
    - Build node dependency relationships
    """

    def parse(self, flow: 'Flow') -> ExecutionGraph:
        """
        Parse a flow definition into an execution graph.
        
        Args:
            flow: The flow definition to parse
            
        Returns:
            ExecutionGraph containing the parsed structure
            
        Raises:
            FlowValidationError: If the flow is invalid
        """
        nodes = {node.id: node for node in (flow.nodes or [])}
        lines = flow.lines or []
        
        # Build edge maps
        edges: Dict[str, List[str]] = defaultdict(list)  # node_id -> successor_ids
        reverse_edges: Dict[str, List[str]] = defaultdict(list)  # node_id -> predecessor_ids
        
        for line in lines:
            from_id = line.fromNodeId
            to_id = line.toNodeId
            if from_id in nodes and to_id in nodes:
                edges[from_id].append(to_id)
                reverse_edges[to_id].append(from_id)
        
        # Find start and end nodes
        start_nodes = self._find_start_nodes(nodes, reverse_edges)
        end_nodes = self._find_end_nodes(nodes, edges)
        
        # Compute topological order
        topological_order = self._topological_sort(nodes, edges)

        return ExecutionGraph(
            nodes=nodes,
            edges=dict(edges),
            reverse_edges=dict(reverse_edges),
            start_nodes=start_nodes,
            end_nodes=end_nodes,
            topological_order=topological_order
        )

    def validate(self, flow: 'Flow', *, require_end_node: bool = True) -> ValidationResult:
        """
        Validate a flow definition.
        
        Checks:
        - Flow has at least one node
        - Flow has exactly one start node
        - Flow has exactly one end node (when require_end_node=True)
        - No cycles in the graph
        - All nodes are reachable
        
        Args:
            flow: The flow to validate
            require_end_node: Whether an explicit end node is required
            
        Returns:
            ValidationResult with any errors found
        """
        errors = []
        warnings = []
        
        nodes = flow.nodes or []
        lines = flow.lines or []
        
        # Check for empty flow
        if not nodes:
            errors.append("Flow has no nodes")
            return ValidationResult(valid=False, errors=errors)
        
        # Build node map
        node_map = {node.id: node for node in nodes}
        
        start_nodes = [n for n in nodes if self._normalize_node_type(getattr(n, 'type', None)) == "start"]
        end_nodes = [n for n in nodes if self._normalize_node_type(getattr(n, 'type', None)) == "end"]
        
        # Validate start nodes
        if len(start_nodes) == 0:
            errors.append("Flow must have a start node")
        elif len(start_nodes) > 1:
            errors.append(f"Flow must have exactly one start node, found {len(start_nodes)}")
        
        # Validate end nodes (explicit type="end")
        if require_end_node:
            if len(end_nodes) == 0:
                errors.append("Flow must have an end node")
            elif len(end_nodes) > 1:
                errors.append(f"Flow must have exactly one end node, found {len(end_nodes)}")
        else:
            if len(end_nodes) > 1:
                errors.append(f"Flow must have at most one end node, found {len(end_nodes)}")
        
        # Build edge maps for validation
        edges: Dict[str, List[str]] = defaultdict(list)
        reverse_edges: Dict[str, List[str]] = defaultdict(list)
        
        for line in lines:
            from_id = line.fromNodeId
            to_id = line.toNodeId
            
            # Validate line references
            if from_id not in node_map:
                errors.append(f"Line references non-existent source node: {from_id}")
            if to_id not in node_map:
                errors.append(f"Line references non-existent target node: {to_id}")
            
            if from_id in node_map and to_id in node_map:
                edges[from_id].append(to_id)
                reverse_edges[to_id].append(from_id)
        
        # Validate start node has no predecessors
        for start_node in start_nodes:
            if reverse_edges.get(start_node.id):
                errors.append(f"Start node {start_node.id} should not have incoming edges")
        
        # Validate end node has no successors
        for end_node in end_nodes:
            if edges.get(end_node.id):
                errors.append(f"End node {end_node.id} should not have outgoing edges")
        
        # Check for cycles
        if self._detect_cycles(node_map, edges):
            errors.append("Flow contains cycles")
        
        # Check connectivity (all nodes reachable from start)
        if start_nodes and len(errors) == 0:
            reachable = self._find_reachable_nodes(start_nodes[0].id, edges)
            unreachable = set(node_map.keys()) - reachable
            if unreachable:
                warnings.append(f"Nodes not reachable from start: {unreachable}")
        
        return ValidationResult(
            valid=len(errors) == 0,
            errors=errors,
            warnings=warnings
        )

    def _find_start_nodes(
        self,
        nodes: Dict[str, 'Node'],
        reverse_edges: Dict[str, List[str]]
    ) -> List[str]:
        """Find all start nodes (type='start' or no predecessors)"""
        start_nodes = []
        
        for node_id, node in nodes.items():
            node_type = self._normalize_node_type(getattr(node, 'type', None))
            # Explicit start node type
            if node_type == "start":
                start_nodes.append(node_id)
            # Or nodes with no predecessors (excluding explicit end nodes)
            elif not reverse_edges.get(node_id) and node_type != "end":
                if node_id not in start_nodes:
                    start_nodes.append(node_id)
        
        return start_nodes

    def _find_end_nodes(
        self,
        nodes: Dict[str, 'Node'],
        edges: Dict[str, List[str]]
    ) -> List[str]:
        """Find all end nodes (type='end' or no successors)"""
        end_nodes = []
        
        for node_id, node in nodes.items():
            node_type = self._normalize_node_type(getattr(node, 'type', None))
            # Explicit end node type
            if node_type == "end":
                end_nodes.append(node_id)
            # Or nodes with no successors (excluding explicit start nodes)
            elif not edges.get(node_id) and node_type != "start":
                if node_id not in end_nodes:
                    end_nodes.append(node_id)
        
        return end_nodes

    def _normalize_node_type(self, node_type: Any) -> str:
        return str(node_type or "").strip().lower()

    def _topological_sort(
        self,
        nodes: Dict[str, 'Node'],
        edges: Dict[str, List[str]]
    ) -> List[str]:
        """
        Perform topological sort using Kahn's algorithm.
        Returns nodes in execution order.
        """
        # Calculate in-degrees
        in_degree = {node_id: 0 for node_id in nodes}
        for successors in edges.values():
            for succ in successors:
                if succ in in_degree:
                    in_degree[succ] += 1
        
        # Queue of nodes with no incoming edges
        queue = [node_id for node_id, degree in in_degree.items() if degree == 0]
        result = []
        
        while queue:
            # Sort queue to ensure deterministic order
            queue.sort()
            node_id = queue.pop(0)
            result.append(node_id)
            
            # Remove edges from this node
            for successor in edges.get(node_id, []):
                in_degree[successor] -= 1
                if in_degree[successor] == 0:
                    queue.append(successor)
        
        # If we couldn't process all nodes, there's a cycle
        if len(result) != len(nodes):
            raise CycleDetectedError()
        
        return result

    def _detect_cycles(
        self,
        nodes: Dict[str, 'Node'],
        edges: Dict[str, List[str]]
    ) -> bool:
        """Detect if the graph has any cycles using DFS"""
        WHITE, GRAY, BLACK = 0, 1, 2
        color = {node_id: WHITE for node_id in nodes}
        
        def dfs(node_id: str) -> bool:
            color[node_id] = GRAY
            
            for successor in edges.get(node_id, []):
                if color[successor] == GRAY:
                    # Back edge found - cycle detected
                    return True
                if color[successor] == WHITE:
                    if dfs(successor):
                        return True
            
            color[node_id] = BLACK
            return False
        
        for node_id in nodes:
            if color[node_id] == WHITE:
                if dfs(node_id):
                    return True
        
        return False

    def _find_reachable_nodes(
        self,
        start_id: str,
        edges: Dict[str, List[str]]
    ) -> Set[str]:
        """Find all nodes reachable from start using BFS"""
        reachable = {start_id}
        queue = [start_id]
        
        while queue:
            current = queue.pop(0)
            for successor in edges.get(current, []):
                if successor not in reachable:
                    reachable.add(successor)
                    queue.append(successor)
        
        return reachable

    def build_dependency_graph(
        self,
        nodes: List['Node'],
        lines: List['Line']
    ) -> Dict[str, List[str]]:
        """
        Build a dependency graph from nodes and lines.
        
        Args:
            nodes: List of node definitions
            lines: List of line definitions
            
        Returns:
            Dict mapping node_id to list of predecessor node_ids
        """
        node_ids = {node.id for node in nodes}
        dependencies: Dict[str, List[str]] = {node_id: [] for node_id in node_ids}
        
        for line in lines:
            if line.toNodeId in dependencies and line.fromNodeId in node_ids:
                dependencies[line.toNodeId].append(line.fromNodeId)
        
        return dependencies

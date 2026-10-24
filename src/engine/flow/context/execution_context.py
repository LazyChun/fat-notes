# Execution context for flow execution
import re
import time
from typing import Dict, Any, Optional, List, Tuple
from dataclasses import dataclass, field

from .scope import Scope
from .variable_manager import VariableManager
from ..core.models import ExecutionStatus, FlowStatus, NodeState, FlowState, ExecutionGraph


# Pattern to match variable references like ${nodeId.paramId}
VAR_REF_PATTERN = re.compile(r'\$\{([^}]+)\}')
# Pattern to match varRef marker
VAR_REF_MARKER = "$[varRef]&"
_DOLLAR_ROOT_PATTERN = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*)")
_DOLLAR_REF_PATTERN = re.compile(
    r"\$([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\[\d+\])*(?:&)?)"
)


@dataclass
class NodeOutput:
    """Output from a node execution"""
    status: ExecutionStatus
    outputs: Dict[str, Any] = field(default_factory=dict)
    timestamp: float = 0


class ExecutionContext:
    """
    Manages the execution state and context for a flow execution.
    Handles variable resolution, node outputs, and execution tracking.
    """

    def __init__(
        self,
        session_id: str,
        flow: Any,  # Flow object
        graph: ExecutionGraph,
        inputs: Dict[str, Any] = None,
        parent: Optional["ExecutionContext"] = None,
    ):
        self.session_id = session_id
        self.flow = flow
        self.graph = graph
        self.inputs = inputs or {}
        self.parent = parent

        self.event_emitter = None

        self._resources: Dict[str, Any] = {}
        
        # Variable management
        self.variables = VariableManager()
        
        # Node outputs storage
        self._node_outputs: Dict[str, NodeOutput] = {}
        
        # Execution state
        self.status = FlowStatus.PENDING
        self.current_node_id: Optional[str] = None
        self.execution_path: List[str] = []
        self.start_time: Optional[float] = None
        self.end_time: Optional[float] = None
        
        # Initialize inputs as flow variables
        for key, value in self.inputs.items():
            self.variables.set(key, value, Scope.FLOW)
        
        # Set system variables
        self._init_system_variables()

    def set_resource(self, key: str, value: Any) -> None:
        k = "" if key is None else str(key).strip()
        if not k:
            return
        self._resources[k] = value

    def get_resource(self, key: str, default: Any = None) -> Any:
        k = "" if key is None else str(key).strip()
        if not k:
            return default
        if k in self._resources:
            return self._resources.get(k, default)
        if self.parent is not None:
            return self.parent.get_resource(k, default)
        return default

    def remove_resource(self, key: str) -> Any:
        k = "" if key is None else str(key).strip()
        if not k:
            return None
        return self._resources.pop(k, None)

    def _init_system_variables(self) -> None:
        """Initialize system variables"""
        self.variables.set_system_variables({
            "currentTime": time.time(),
            "sessionId": self.session_id,
            "flowId": self.flow.id if hasattr(self.flow, 'id') else None
        })

    def get_node_output(self, node_id: str) -> Optional[NodeOutput]:
        """Get the output of a specific node"""
        out = self._node_outputs.get(node_id)
        if out is not None:
            return out
        if self.parent is not None:
            return self.parent.get_node_output(node_id)
        return None

    def _get_node_param_value(self, node_id: str, param_id: str) -> Any:
        """
        Get a parameter value from a node's output, handling both ID and Name lookups.
        Useful when outputs are keyed by Name but requested by ID (UUID).
        """
        if node_id not in self.graph.nodes and self.parent is not None:
            return self.parent._get_node_param_value(node_id, param_id)

        node_output = self.get_node_output(node_id)
        if not node_output:
            return None
            
        # 1. Try direct match (ID)
        if param_id in node_output.outputs:
            return node_output.outputs[param_id]
            
        node = self.graph.nodes.get(node_id)
        if not node:
            return None

        out_params = getattr(node, "outParams", []) or []
        
        # For StartNode, inParams are effectively outputs, so include them in lookup
        if getattr(node, "type", "") == "start":
            in_params = getattr(node, "inParams", []) or []
            # Combine safely
            out_params = list(out_params) + list(in_params)

        target = None
        for p in out_params:
            if getattr(p, "id", None) == param_id:
                target = p
                break
        if target is None:
            return None

        def _norm_str(raw: Any) -> str:
            if raw is None:
                return ""
            try:
                s = str(raw)
            except Exception:
                return ""
            return s.strip()

        def _param_out_key(param: Any) -> str:
            name = _norm_str(getattr(param, "name", None))
            if name:
                return name
            field_key = _norm_str(getattr(param, "fieldKey", None))
            if field_key:
                return field_key
            pid = getattr(param, "id", None)
            if pid is None:
                return ""
            return _norm_str(pid)

        p_name = _norm_str(getattr(target, "name", None))
        p_key = _norm_str(getattr(target, "fieldKey", None))
        if p_key and p_key in node_output.outputs:
            return node_output.outputs[p_key]
        if p_name and p_name in node_output.outputs:
            return node_output.outputs[p_name]

        parent_id = getattr(target, "parentId", None)
        if not parent_id:
            root_key = _param_out_key(target)
            if root_key and root_key in node_output.outputs:
                return node_output.outputs[root_key]
            return None

        out_params_by_id: Dict[str, Any] = {
            str(getattr(p, "id")): p for p in out_params if getattr(p, "id", None) is not None
        }

        chain: List[Any] = []
        seen: set = set()
        cur = target
        while cur is not None:
            chain.append(cur)
            cur_id = getattr(cur, "id", None)
            if cur_id is not None:
                cur_id_str = str(cur_id)
                if cur_id_str in seen:
                    break
                seen.add(cur_id_str)
            cur_parent = getattr(cur, "parentId", None)
            if not cur_parent:
                break
            cur = out_params_by_id.get(str(cur_parent))

        if not chain:
            return None
        chain.reverse()

        root_key = _param_out_key(chain[0])
        if not root_key or root_key not in node_output.outputs:
            return None

        cur_val = node_output.outputs.get(root_key)
        for p in chain[1:]:
            k = _norm_str(getattr(p, "name", None)) or _norm_str(getattr(p, "fieldKey", None))
            if not k:
                return None
            if isinstance(cur_val, dict):
                cur_val = cur_val.get(k)
                continue
            if isinstance(cur_val, list) and k.isdigit():
                idx = int(k)
                cur_val = cur_val[idx] if 0 <= idx < len(cur_val) else None
                continue
            return None

        return cur_val

    def set_node_output(self, node_id: str, output: NodeOutput) -> None:
        """Set the output of a node"""
        self._node_outputs[node_id] = output
        
        # Also store outputs in flow scope for variable references
        for key, value in output.outputs.items():
            # Store as nodeId.paramId format
            var_name = f"{node_id}.{key}"
            self.variables.set(var_name, value, Scope.FLOW)

    def get_variable(self, name: str, scope: Optional[Scope] = None) -> Any:
        """Get a variable value"""
        val = self.variables.get(name, scope)
        if val is not None:
            return val
        if self.parent is not None:
            return self.parent.get_variable(name, scope)
        return val

    def set_variable(self, name: str, value: Any, scope: Scope) -> None:
        """Set a variable value"""
        self.variables.set(name, value, scope)

    def resolve_var_ref(self, var_ref: Any) -> Any:
        """
        Resolve a VarRef object to its actual value.
        
        VarRef structure:
        - paramId: str - The parameter ID to get
        - varType: str - Type: "page", "system", "flow", "varGroup", "expression", "alarm", "linkage"
        - nodeId: Optional[str] - The node ID to get output from
        """
        if var_ref is None:
            return None
            
        var_type = getattr(var_ref, 'varType', None) or (var_ref.get('varType') if isinstance(var_ref, dict) else None)
        param_id = getattr(var_ref, 'paramId', None) or (var_ref.get('paramId') if isinstance(var_ref, dict) else None)
        node_id = getattr(var_ref, 'nodeId', None) or (var_ref.get('nodeId') if isinstance(var_ref, dict) else None)
        
        if var_type == "flow" and node_id:
            # Get from node output via helper (handles UUID -> Name mapping)
            val = self._get_node_param_value(node_id, param_id)
            if val is not None:
                return val
            
            # Try from variables
            var_name = f"{node_id}.{param_id}"
            val2 = self.variables.get(var_name)
            if val2 is not None:
                return val2
            if self.parent is not None:
                return self.parent.resolve_var_ref(var_ref)
            return None
        elif var_type == "system":
            return self.variables.get(param_id, Scope.SYSTEM)
        elif var_type == "page":
            return self.variables.get(param_id, Scope.PAGE)
        elif var_type == "alarm":
            # 告警变量：由调用方（如 fat-monitor 触发行为）通过 flow inputs
            # 传入，初始化时挂在 FLOW 作用域下；取不到时回退到全作用域查找
            val = self.variables.get(param_id, Scope.FLOW)
            if val is None:
                val = self.variables.get(param_id)
            return val
        elif var_type == "linkage":
            # 联动变量：事件联动写入 flow inputs，初始化时挂在 FLOW 作用域
            val = self.variables.get(param_id, Scope.FLOW)
            if val is None and isinstance(self.inputs, dict):
                val = self.inputs.get(param_id)
            if val is None:
                val = self.variables.get(param_id)
            return val
        elif var_type == "varGroup":
            return self.variables.get(param_id)
        else:
            # Default: try to find in any scope
            return self.variables.get(param_id)

    def resolve_value(self, value: Any) -> Any:
        """
        Resolve a value that may contain variable references.
        
        Supports:
        - "$[varRef]&" marker indicating varRef should be used
        - "${nodeId.paramId}" inline variable references
        - "$var.xxx" and "$var[idx]&" references
        - Plain values
        """
        if value is None:
            return None
            
        if not isinstance(value, str):
            return value
        
        # Check for varRef marker - this means the value should come from varRef
        if value == VAR_REF_MARKER:
            return None  # Caller should use varRef instead

        base: Any = value
        if "${" in value:
            base = self._resolve_inline_references(value)
            if not isinstance(base, str):
                return base

        if not isinstance(base, str) or "$" not in base or base.startswith("${"):
            return base

        stripped = base.strip()
        m_full = _DOLLAR_REF_PATTERN.fullmatch(stripped)
        if m_full and stripped.startswith("$") and not stripped.startswith("${"):
            expr = m_full.group(1)
            return self._resolve_dollar_expr(expr)

        def replace_dollar(match: re.Match) -> str:
            expr = match.group(1)
            resolved = self._resolve_dollar_expr(expr)
            return match.group(0) if resolved is None else str(resolved)

        return _DOLLAR_REF_PATTERN.sub(replace_dollar, base)

    def _parse_dollar_expr(self, expr: str) -> Tuple[Optional[str], List[Any], bool]:
        text = (expr or "").strip()
        if not text:
            return None, [], False
        if text.endswith("&"):
            text = text[:-1].rstrip()
        
        # Try to match root variable name
        m = _DOLLAR_ROOT_PATTERN.match(text)
        if not m:
            return None, [], False
        
        root = m.group(1)
        i = m.end()
        segments: List[Any] = []
        
        while i < len(text):
            ch = text[i]
            if ch == ".":
                m2 = re.match(r"\.([A-Za-z_][A-Za-z0-9_-]*)", text[i:])
                if not m2:
                    break
                segments.append(m2.group(1))
                i += len(m2.group(0))
                continue
            if ch == "[":
                m3 = re.match(r"\[(\d+)\]", text[i:])
                if not m3:
                    break
                segments.append(int(m3.group(1)))
                i += len(m3.group(0))
                continue
            break
            
        return root, segments, i == len(text)

    def _resolve_dollar_expr(self, expr: str) -> Any:
        root, segments, ok = self._parse_dollar_expr(expr)
        if not ok or not root:
            return None

        current: Any = self.get_variable(root)
        seg_index = 0
        if current is None and seg_index < len(segments) and isinstance(segments[seg_index], str):
            alt_key = f"{root}.{segments[seg_index]}"
            alt_val = self.get_variable(alt_key)
            if alt_val is not None:
                current = alt_val
                seg_index += 1

        for seg in segments[seg_index:]:
            if current is None:
                return None
            if isinstance(seg, int):
                if isinstance(current, (list, tuple)) and 0 <= seg < len(current):
                    current = current[seg]
                else:
                    return None
                continue
            if isinstance(current, dict):
                current = current.get(seg)
                continue
            if hasattr(current, seg):
                current = getattr(current, seg)
                continue
            return None
        return current

    def _resolve_inline_references(self, value: str) -> Any:
        """Resolve inline variable references in a string"""
        # If the entire string is a single reference, return the actual value
        match = VAR_REF_PATTERN.fullmatch(value)
        if match:
            ref_path = match.group(1)
            return self._resolve_ref_path(ref_path)
        
        # Otherwise, replace all references with string values
        def replace_ref(match):
            ref_path = match.group(1)
            resolved = self._resolve_ref_path(ref_path)
            return str(resolved) if resolved is not None else ""
        
        return VAR_REF_PATTERN.sub(replace_ref, value)

    def _resolve_ref_path(self, ref_path: str) -> Any:
        """Resolve a reference path like 'nodeId.paramId' or just 'varName'"""
        if "." in ref_path:
            parts = ref_path.split(".", 1)
            node_id, param_id = parts[0], parts[1]
            
            # Try to get from node outputs first
            val = self._get_node_param_value(node_id, param_id)
            if val is not None:
                return val
            
            # Try full path as variable
            v = self.variables.get(ref_path)
            if v is not None:
                return v
            if self.parent is not None:
                return self.parent._resolve_ref_path(ref_path)
            return None
        else:
            # Simple variable name
            v2 = self.variables.get(ref_path)
            if v2 is not None:
                return v2
            if self.parent is not None:
                return self.parent._resolve_ref_path(ref_path)
            return None

    def record_node_start(self, node_id: str) -> None:
        """Record that a node has started execution"""
        self.current_node_id = node_id
        self.execution_path.append(node_id)

    def record_node_end(self, node_id: str) -> None:
        """Record that a node has finished execution"""
        if self.current_node_id == node_id:
            self.current_node_id = None

    def is_node_completed(self, node_id: str) -> bool:
        """Check if a node has completed execution"""
        output = self.get_node_output(node_id)
        return output is not None and output.status in [ExecutionStatus.SUCCESS, ExecutionStatus.SKIPPED]

    def are_predecessors_complete(self, node_id: str) -> bool:
        """Check if all predecessor nodes have completed"""
        predecessors = self.graph.reverse_edges.get(node_id, [])
        return all(self.is_node_completed(pred_id) for pred_id in predecessors)

    def to_state(self) -> FlowState:
        """Convert current context to FlowState for persistence"""
        node_states = {}
        for node_id, output in self._node_outputs.items():
            node_states[node_id] = NodeState(
                node_id=node_id,
                status=output.status,
                outputs=output.outputs
            )
        
        return FlowState(
            session_id=self.session_id,
            flow_id=self.flow.id if hasattr(self.flow, 'id') else "",
            status=self.status,
            start_time=self.start_time or time.time(),
            end_time=self.end_time,
            current_node_id=self.current_node_id,
            node_states=node_states,
            variables=self.variables.get_all_merged(),
            execution_path=self.execution_path.copy()
        )

    def clone(self) -> 'ExecutionContext':
        """Create a clone of the context (for sub-flows)"""
        clone = ExecutionContext(
            session_id=f"{self.session_id}_sub",
            flow=self.flow,
            graph=self.graph,
            inputs=self.inputs.copy(),
            parent=self.parent,
        )
        clone.variables = self.variables.clone()
        return clone

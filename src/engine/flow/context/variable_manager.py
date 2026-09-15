# Variable manager for flow execution
from typing import Dict, Any, Optional, List
from .scope import Scope
from ..error.exceptions import VariableNotFoundError


class VariableManager:
    """Manages variables across different scopes during flow execution"""

    def __init__(self):
        self._scopes: Dict[Scope, Dict[str, Any]] = {
            Scope.SYSTEM: {},
            Scope.FLOW: {},
            Scope.NODE: {},
            Scope.LOOP: {},
            Scope.PAGE: {}
        }
        self._scope_stack: List[Scope] = []
        self._loop_stack: List[Dict[str, Any]] = []  # Stack for nested loops

    def get(self, name: str, scope: Optional[Scope] = None) -> Any:
        """
        Get variable value by name.
        If scope is not specified, searches in order: LOOP -> NODE -> FLOW -> PAGE -> SYSTEM
        """
        if scope:
            if scope == Scope.LOOP and self._loop_stack:
                # Get from current loop scope
                return self._loop_stack[-1].get(name)
            return self._scopes[scope].get(name)
        
        # Search by priority
        search_order = [Scope.LOOP, Scope.NODE, Scope.FLOW, Scope.PAGE, Scope.SYSTEM]
        
        for s in search_order:
            if s == Scope.LOOP and self._loop_stack:
                if name in self._loop_stack[-1]:
                    return self._loop_stack[-1][name]
            elif name in self._scopes[s]:
                return self._scopes[s][name]
        
        return None

    def set(self, name: str, value: Any, scope: Scope) -> None:
        """Set variable value in specified scope"""
        if scope == Scope.LOOP:
            if self._loop_stack:
                self._loop_stack[-1][name] = value
            else:
                # Create new loop scope if none exists
                self._loop_stack.append({name: value})
        else:
            self._scopes[scope][name] = value

    def has(self, name: str, scope: Optional[Scope] = None) -> bool:
        """Check if variable exists"""
        if scope:
            if scope == Scope.LOOP and self._loop_stack:
                return name in self._loop_stack[-1]
            return name in self._scopes[scope]
        
        # Search all scopes
        for s in [Scope.LOOP, Scope.NODE, Scope.FLOW, Scope.PAGE, Scope.SYSTEM]:
            if s == Scope.LOOP and self._loop_stack:
                if name in self._loop_stack[-1]:
                    return True
            elif name in self._scopes[s]:
                return True
        return False

    def delete(self, name: str, scope: Scope) -> None:
        """Delete variable from specified scope"""
        if scope == Scope.LOOP and self._loop_stack:
            self._loop_stack[-1].pop(name, None)
        else:
            self._scopes[scope].pop(name, None)

    def push_scope(self, scope: Scope) -> None:
        """Push a new scope (for entering loops, etc.)"""
        self._scope_stack.append(scope)
        if scope == Scope.LOOP:
            self._loop_stack.append({})

    def pop_scope(self) -> Optional[Scope]:
        """Pop the current scope"""
        if self._scope_stack:
            scope = self._scope_stack.pop()
            if scope == Scope.LOOP and self._loop_stack:
                self._loop_stack.pop()
            return scope
        return None

    def clear_scope(self, scope: Scope) -> None:
        """Clear all variables in a scope"""
        if scope == Scope.LOOP and self._loop_stack:
            self._loop_stack[-1].clear()
        else:
            self._scopes[scope].clear()

    def get_all(self, scope: Scope) -> Dict[str, Any]:
        """Get all variables in a scope"""
        if scope == Scope.LOOP and self._loop_stack:
            return self._loop_stack[-1].copy()
        return self._scopes[scope].copy()

    def get_all_merged(self) -> Dict[str, Any]:
        """Get all variables merged (later scopes override earlier)"""
        merged = {}
        # Merge in reverse priority order so higher priority scopes override
        for scope in [Scope.SYSTEM, Scope.PAGE, Scope.FLOW, Scope.NODE]:
            merged.update(self._scopes[scope])
        if self._loop_stack:
            merged.update(self._loop_stack[-1])
        return merged

    def set_system_variables(self, variables: Dict[str, Any]) -> None:
        """Set system variables (like current time, etc.)"""
        self._scopes[Scope.SYSTEM].update(variables)

    def clone(self) -> 'VariableManager':
        """Create a shallow clone of the variable manager"""
        clone = VariableManager()
        for scope in self._scopes:
            clone._scopes[scope] = self._scopes[scope].copy()
        clone._scope_stack = self._scope_stack.copy()
        clone._loop_stack = [d.copy() for d in self._loop_stack]
        return clone

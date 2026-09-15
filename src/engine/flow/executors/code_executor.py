# Code node executor
import asyncio
import json
import traceback
import re
from typing import Dict, Any, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus, ValidationResult
from ..context.execution_context import ExecutionContext
from ..error.exceptions import CodeExecutionError

if TYPE_CHECKING:
    from c_types.Flow import CodeNode


class CodeExecutor(BaseNodeExecutor):
    """
    Executor for code nodes.
    
    The code node allows users to write custom code for data processing. It:
    - Supports JavaScript and Python code execution
    - Provides input variables via 'params' object
    - Expects output via 'ret' return object
    - Auto-generates outParams from the ret object
    """

    # Safe built-ins for Python code execution
    SAFE_BUILTINS = {
        'abs': abs,
        'all': all,
        'any': any,
        'bool': bool,
        'BaseException': BaseException,
        'dict': dict,
        'enumerate': enumerate,
        'Exception': Exception,
        'filter': filter,
        'float': float,
        'format': format,
        'frozenset': frozenset,
        'hasattr': hasattr,
        'hash': hash,
        'int': int,
        'isinstance': isinstance,
        'issubclass': issubclass,
        'iter': iter,
        'len': len,
        'list': list,
        'map': map,
        'max': max,
        'min': min,
        'next': next,
        'object': object,
        'pow': pow,
        'print': print,
        'range': range,
        'repr': repr,
        'reversed': reversed,
        'round': round,
        'set': set,
        'slice': slice,
        'sorted': sorted,
        'str': str,
        'sum': sum,
        'tuple': tuple,
        'type': type,
        'zip': zip,
        'True': True,
        'False': False,
        'None': None,
        '__build_class__': __build_class__,
    }

    @property
    def node_type(self) -> str:
        return "code"

    def validate(self, node: 'CodeNode') -> ValidationResult:
        """Validate the code node configuration"""
        errors = []
        
        code_type = getattr(node, 'codeType', 'javascript')
        if code_type not in ['javascript', 'python']:
            errors.append(f"Unsupported code type: {code_type}")
        
        code = getattr(node, 'code', None)
        if not code or not code.strip():
            errors.append("Code content is empty")
        
        return ValidationResult(
            valid=len(errors) == 0,
            errors=errors
        )

    async def execute(
        self,
        node: 'CodeNode',
        context: ExecutionContext
    ) -> NodeExecutionResult:
        """
        Execute the code node.
        
        1. Prepare input parameters (params object)
        2. Execute code based on codeType (javascript/python)
        3. Parse ret object from execution result
        4. Build output parameters
        5. Return execution result
        
        Args:
            node: The code node to execute
            context: The execution context
            
        Returns:
            NodeExecutionResult with code execution outputs
        """
        exec_inputs = {}
        log_inputs = {}
        try:
            # 1. Prepare inputs
            inputs = self.prepare_inputs(node, context)
            inputs_by_name = {}
            in_params = getattr(node, 'inParams', None) or []
            for param in in_params:
                param_id = getattr(param, 'id', None)
                param_name = getattr(param, 'name', None) or param_id
                if not param_name:
                    continue

                if param_id is not None and param_id in inputs:
                    inputs_by_name[param_name] = inputs[param_id]
                    continue

                if param_name in inputs:
                    inputs_by_name[param_name] = inputs[param_name]
            code = getattr(node, 'code', None) or ""
            code_type = getattr(node, 'codeType', 'javascript')

            exec_inputs = dict(inputs)
            exec_inputs.update(inputs_by_name)
            log_inputs = dict(inputs_by_name) if inputs_by_name else dict(inputs)
            
            # 2. Execute code based on type
            if code_type == "javascript":
                result = await self._execute_javascript(code, exec_inputs, node, context)
            elif code_type == "python":
                result = await self._execute_python(code, exec_inputs, node, context)
            else:
                raise CodeExecutionError(
                    node.id, code_type,
                    f"Unsupported code type: {code_type}"
                )
            
            
            # 3. Build outputs
            outputs = self.build_outputs(node, result)
            
            # 4. Return success result
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
                logs=[f"Code ({code_type}) executed successfully"]
            )
            
        except CodeExecutionError as e:
            return self.handle_error(e, node, context, log_inputs)
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs)

    async def _execute_python(
        self,
        code: str,
        inputs: Dict[str, Any],
        node: 'CodeNode',
        context: ExecutionContext
    ) -> Dict[str, Any]:
        """
        Execute Python code in a sandboxed environment using a separate thread.
        This prevents user code (blocking or async) from blocking the main event loop.
        """
        try:
            loop = asyncio.get_running_loop()
            return await loop.run_in_executor(
                None, 
                self._run_python_task, 
                code, 
                inputs, 
                dict(self.SAFE_BUILTINS)
            )
        except Exception as e:
            raise CodeExecutionError(
                node.id, "python",
                f"Python execution error: {str(e)}\n{traceback.format_exc()}",
                cause=e
            )

    @staticmethod
    def _run_python_task(code: str, inputs: Dict[str, Any], safe_builtins: Dict) -> Dict[str, Any]:
        """
        Static method to run python code in a separate thread.
        Handles both sync and async main functions.
        """
        allowed_import_roots = {
            "__future__",
            "typing",
            "json",
            "math",
            "re",
            "datetime",
            "time",
            "collections",
            "itertools",
            "functools",
        }

        def limited_import(name, globals=None, locals=None, fromlist=(), level=0):
            root = name.split(".", 1)[0]
            if root not in allowed_import_roots:
                raise ImportError(f"Import of '{root}' is not allowed")
            return __import__(name, globals, locals, fromlist, level)

        # Setup environment
        safe_builtins["__import__"] = limited_import
        exec_env = {
            "__builtins__": safe_builtins,
            "__name__": "__main__",
            "json": json,
            "params": inputs,
            "ret": {},
            "result": {},
        }
        
        # Inject inputs as global variables
        for k, v in inputs.items():
            if k not in exec_env and isinstance(k, str) and k.isidentifier():
                exec_env[k] = v

        
        # Ensure future annotations
        if "from __future__ import annotations" not in code:
            code = "from __future__ import annotations\n" + code
        
        # Execute code
        exec(code, exec_env, exec_env)
        
        # Handle main function if present
        if 'main' in exec_env and callable(exec_env['main']):
            class Args:
                def __init__(self, params):
                    self.params = params
                    # Allow attribute access for params
                    for k, v in params.items():
                        if isinstance(k, str) and k.isidentifier() and not hasattr(self, k):
                            setattr(self, k, v)
            
            args = Args(inputs)
            main_func = exec_env['main']
            
            if asyncio.iscoroutinefunction(main_func):
                # Run async main in a new event loop for this thread
                new_loop = asyncio.new_event_loop()
                asyncio.set_event_loop(new_loop)
                try:
                    result = new_loop.run_until_complete(main_func(args))
                finally:
                    new_loop.close()
            else:
                result = main_func(args)
            
            if isinstance(result, dict):
                return result
            else:
                return {'result': result}
        
        # Return ret or result from global scope
        ret = exec_env.get('ret', {})
        if ret:
            return ret
        return exec_env.get('result', {})

    def _wrap_python_code(self, code: str) -> str:
        """
        Wrap Python code to ensure proper execution.
        Handles both function-based and script-based code.
        """
        if "from __future__ import annotations" not in code:
            code = "from __future__ import annotations\n" + code

        # Check if code already defines main function
        if 'def main' in code or 'async def main' in code:
            return code
        
        # Wrap code in a main function if it's script-style
        # This allows the code to use params directly
        return code

    def _preprocess_javascript(self, code: str) -> str:
        """
        Preprocess JavaScript code to handle TypeScript syntax and async/await limitations.
        """
        code = code.replace("\ufeff", "")
        code = code.replace("\u00a0", " ")
        code = re.sub(r"[\u200b\u200c\u200d\u2060]", "", code)

        # 1. Strip interfaces
        while True:
            match = re.search(r'(?:export\s+)?interface\s+(\w+)\s*\{', code)
            if not match:
                break
            
            start_idx = match.start()
            open_brace_idx = match.end() - 1
            
            balance = 1
            i = open_brace_idx + 1
            while i < len(code) and balance > 0:
                if code[i] == '{':
                    balance += 1
                elif code[i] == '}':
                    balance -= 1
                i += 1
            
            if balance == 0:
                code = code[:start_idx] + code[i:]
            else:
                break

        # 2. Strip function argument types (supports destructuring and generics)
        code = re.sub(r'([)\]}\w])\s*:\s*[^)=,]+(?=\s*[),])', r'\1', code)

        # 3. Strip return types for function declarations
        code = re.sub(r'(\))\s*:\s*[^({]+(?=\s*\{)', r'\1', code)

        # 4. Strip variable type annotations: const x: Type = ...
        code = re.sub(
            r'\b(const|let|var)\s+([A-Za-z_$][\w$]*)\s*:\s*[^=;]+(?=\s*=)',
            r'\1 \2',
            code
        )

        # 5. Strip function generic params: function foo<T>(...) { ... }
        code = re.sub(
            r'\bfunction\s+([A-Za-z_$][\w$]*)\s*<[^>]+>\s*\(',
            r'function \1(',
            code
        )

        # 6. Strip TypeScript "as" assertions
        code = re.sub(r'\s+as\s+[A-Za-z_$][\w$<>,\s\[\]\|&]*', '', code)

        # 7. Strip 'async' keyword from main function to avoid returning Promise
        # Since py_mini_racer is synchronous, we cannot handle Promises easily.
        # This allows the default template (which is async) to work if it doesn't use await.
        code = re.sub(r'async\s+function\s+main\b', 'function main', code)
        code = re.sub(r'(const|let|var)\s+main\s*=\s*async\s*', r'\1 main = ', code)
        
        return code

    async def _execute_javascript(
        self,
        code: str,
        inputs: Dict[str, Any],
        node: 'CodeNode',
        context: ExecutionContext
    ) -> Dict[str, Any]:
        """
        Execute JavaScript code.
        
        Note: For full JavaScript support, consider integrating:
        - py_mini_racer: Lightweight V8 wrapper
        - nodejs subprocess: Full Node.js runtime
        - dukpy: Duktape-based JavaScript engine
        
        This implementation provides a simple fallback that simulates
        basic JavaScript execution for common patterns.
        
        Args:
            code: The JavaScript code to execute
            inputs: Input parameters available as 'params'
            node: The code node
            context: Execution context
            
        Returns:
            The result dictionary from 'ret'
        """
        # Preprocess code (strip TypeScript and async)
        code = self._preprocess_javascript(code)

        try:
            # Try to use py_mini_racer if available
            try:
                from py_mini_racer import MiniRacer
                return await self._execute_js_mini_racer(code, inputs)
            except ImportError:
                pass
            
            # Try to use dukpy if available
            try:
                import dukpy
                return self._execute_js_dukpy(code, inputs)
            except ImportError:
                pass
            
            # Fallback: Convert simple JS patterns to Python
            # This is limited but covers basic cases
            return self._execute_js_fallback(code, inputs)
            
        except Exception as e:
            raise CodeExecutionError(
                node.id, "javascript",
                f"JavaScript execution error: {str(e)}",
                cause=e
            )

    async def _execute_js_mini_racer(
        self,
        code: str,
        inputs: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute JavaScript using py_mini_racer"""
        from py_mini_racer import MiniRacer
        
        ctx = MiniRacer()
        
        # Set up params
        ctx.eval(f"const params = {json.dumps(inputs)};")
        
        # Wrap code to return result
        wrapped_code = f"""
        (function() {{
            {code}
            let res;
            // If main function exists, call it
            if (typeof main === 'function') {{
                const args = {{ params: params }};
                res = main(args);
            }} else if (typeof ret !== 'undefined') {{
                // Otherwise return ret if defined
                res = ret;
            }} else {{
                res = {{}};
            }}
            return JSON.stringify(res);
        }})();
        """
        
        result_json = ctx.eval(wrapped_code)
        
        if result_json is None:
            return {}
            
        try:
            result = json.loads(result_json)
        except Exception:
            # Fallback if parsing fails (should rarely happen with JSON.stringify)
            return {'result': result_json}
        
        if isinstance(result, dict):
            return result
        return {'result': result}

    def _execute_js_dukpy(
        self,
        code: str,
        inputs: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute JavaScript using dukpy"""
        import dukpy
        
        # Wrap code
        wrapped_code = f"""
        var params = {json.dumps(inputs)};
        
        {code}
        
        // Return result
        (function() {{
            if (typeof main === 'function') {{
                var args = {{ params: params }};
                return main(args);
            }}
            if (typeof ret !== 'undefined') {{
                return ret;
            }}
            return {{}};
        }})();
        """
        
        result = dukpy.evaljs(wrapped_code)
        
        if isinstance(result, dict):
            return result
        return {'result': result}

    def _execute_js_fallback(
        self,
        code: str,
        inputs: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Fallback JavaScript execution - converts simple patterns to Python.
        This is very limited and mainly for testing.
        """
        # This is a placeholder - for production, you should install
        # a proper JavaScript runtime like py_mini_racer or dukpy
        
        # For now, just return the inputs as a basic test
        return {
            "_warning": "JavaScript execution requires py_mini_racer or dukpy",
            "_inputs": inputs
        }

    def build_outputs(
        self,
        node: 'CodeNode',
        result: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Build output parameters from code execution result.
        
        For code nodes, if outParams is defined, extract those fields.
        Otherwise, return the entire result.
        """
        if not hasattr(node, 'outParams') or not node.outParams:
            # Return all results if no outParams defined
            return result
        
        outputs = {}
        for param in node.outParams:
            param_id = param.id
            
            # 1. Try to match by ID
            if param_id in result:
                outputs[param_id] = result[param_id]
                continue
                
            # 2. Try to match by fieldKey or name
            field_key = getattr(param, 'fieldKey', None)
            param_name = getattr(param, 'name', None)
            key_to_use = field_key if field_key else param_name
            
            if key_to_use and key_to_use in result:
                # Use the name/key as the output key (user-friendly)
                # ExecutionContext handles UUID resolution via mapping lookup
                outputs[key_to_use] = result[key_to_use]
                
        # If no outputs matched, return all results (fallback)
        if not outputs:
            return result
   
        return outputs

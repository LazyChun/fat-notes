import sys
import os
import json
import importlib.util
import traceback

# This wrapper script is used to execute local python scripts from the main application.
# It reads requests from stdin and writes responses to stdout.

# Cache for loaded modules: {script_path: module}
module_cache = {}

def load_module(script_path):
    # Check cache first
    # Note: This prevents hot-reloading. If we want hot-reloading, we need a flag or logic to check mtime.
    # For now, we implement caching as per design "Module caching".
    if script_path in module_cache:
        return module_cache[script_path]
        
    script_name = os.path.basename(script_path)
    module_name = os.path.splitext(script_name)[0]
    
    try:
        spec = importlib.util.spec_from_file_location(module_name, script_path)
        if spec and spec.loader:
            module = importlib.util.module_from_spec(spec)
            sys.modules[module_name] = module
            spec.loader.exec_module(module)
            module_cache[script_path] = module
            return module
    except Exception as e:
        print(f"Error loading module {script_name}: {e}", file=sys.stderr)
        return None
    return None

def main():
    while True:
        try:
            line = sys.stdin.readline()
            if not line:
                break
            
            request = json.loads(line)
            req_id = request.get("id")
            script_name = request.get("script")
            func_name = request.get("func")
            args = request.get("args", [])
            kwargs = request.get("kwargs", {})

            response = {
                "id": req_id,
                "status": "error",
                "result": None,
                "error": None
            }

            try:
                # Security check: ensure script is in localPyScripts directory
                base_dir = os.path.dirname(os.path.abspath(__file__))
                script_path = os.path.join(base_dir, script_name)
                
                # Prevent directory traversal
                if not os.path.abspath(script_path).startswith(base_dir):
                     response["error"] = "Access denied: Script must be in localPyScripts directory"
                elif not os.path.exists(script_path):
                    response["error"] = f"Script {script_name} not found"
                else:
                    module = load_module(script_path)
                    if module:
                        if hasattr(module, func_name):
                            func = getattr(module, func_name)
                            # Call the function
                            # Note: Function should return JSON serializable data
                            result = func(*args, **kwargs)
                            response["status"] = "success"
                            response["result"] = result
                        else:
                            response["error"] = f"Function {func_name} not found in {script_name}"
                    else:
                        response["error"] = f"Failed to load module {script_name}"
            
            except Exception as e:
                response["error"] = str(e)
                response["traceback"] = traceback.format_exc()

            print(json.dumps(response))
            sys.stdout.flush()

        except json.JSONDecodeError:
            print(json.dumps({"status": "error", "error": "Invalid JSON"}))
            sys.stdout.flush()
        except Exception as e:
            print(json.dumps({"status": "error", "error": str(e)}))
            sys.stdout.flush()

if __name__ == "__main__":
    main()

import sys
import os
import csv
import json
import asyncio
import subprocess
import threading
import shutil
import uuid
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from packaging.version import parse as parse_version
from d_types import Resp

# Router
localPkgsApp = APIRouter()

# Path utilities
def get_project_root():
    # current_file is src/services/localPkgsService/localPkgsService.py
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../"))

def get_pkgs_csv_path():
    return os.path.join(get_project_root(), "update_files", "pyPkgs.csv")

def get_local_scripts_dir():
    return os.path.join(get_project_root(), "localPyScripts")

def get_wrapper_path():
    return os.path.join(get_local_scripts_dir(), "wrapper.py")

# Global process management
class ResidentProcess:
    def __init__(self):
        self.process: Optional[subprocess.Popen[str]] = None
        self.lock = threading.RLock()
        self._stderr_thread: Optional[threading.Thread] = None

    def _is_running(self) -> bool:
        return self.process is not None and self.process.poll() is None

    def _drain_stderr(self, stderr) -> None:
        try:
            while True:
                line = stderr.readline()
                if not line:
                    return
        except Exception:
            return

    def start_sync(self) -> None:
        with self.lock:
            if self._is_running():
                return

            wrapper_path = get_wrapper_path()
            if not os.path.exists(wrapper_path):
                raise FileNotFoundError(f"Wrapper script not found at {wrapper_path}")

            python_cmd = shutil.which("python") or "python"
            self.process = subprocess.Popen(
                [python_cmd, wrapper_path],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                bufsize=1,
            )

            if self.process.stderr:
                t = threading.Thread(
                    target=self._drain_stderr,
                    args=(self.process.stderr,),
                    daemon=True,
                )
                t.start()
                self._stderr_thread = t

    async def start(self):
        await asyncio.to_thread(self.start_sync)

    def stop_sync(self) -> None:
        with self.lock:
            if not self.process:
                return
            try:
                self.process.terminate()
                self.process.wait(timeout=2)
            except Exception:
                try:
                    self.process.kill()
                except Exception:
                    pass
            finally:
                try:
                    if self.process.stdin:
                        self.process.stdin.close()
                except Exception:
                    pass
                try:
                    if self.process.stdout:
                        self.process.stdout.close()
                except Exception:
                    pass
                try:
                    if self.process.stderr:
                        self.process.stderr.close()
                except Exception:
                    pass
                self.process = None

    async def stop(self):
        await asyncio.to_thread(self.stop_sync)

    async def restart(self):
        await self.stop()
        await self.start()

    def execute_sync(
        self,
        script: str,
        func: str,
        args: Optional[List[Any]] = None,
        kwargs: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        with self.lock:
            if not self._is_running():
                self.start_sync()

            if not self.process or not self.process.stdin or not self.process.stdout:
                return {"status": "error", "error": "Process not running"}

            req_id = str(uuid.uuid4())
            request_data = {
                "id": req_id,
                "script": script,
                "func": func,
                "args": args or [],
                "kwargs": kwargs or {},
            }

            try:
                self.process.stdin.write(json.dumps(request_data, ensure_ascii=False) + "\n")
                self.process.stdin.flush()

                line = self.process.stdout.readline()
                if not line:
                    self.stop_sync()
                    return {"status": "error", "error": "Process closed stream"}
                return json.loads(line)
            except Exception as e:
                self.stop_sync()
                try:
                    self.start_sync()
                except Exception:
                    pass
                return {"status": "error", "error": str(e)}

    async def execute(
        self,
        script: str,
        func: str,
        args: Optional[List[Any]] = None,
        kwargs: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        return await asyncio.to_thread(self.execute_sync, script, func, args, kwargs)

resident_process = ResidentProcess()

async def _warmup_resident_process() -> None:
    await asyncio.sleep(0.2)

    def _do() -> None:
        try:
            resident_process.execute_sync("user_script.py", "hello", kwargs={"name": "warmup"})
        except Exception:
            return

        for script in (
            "chromadb_script.py",
            "opencv_script.py",
            "paddlepaddle_script.py",
            "paddleocr_script.py",
        ):
            try:
                resident_process.execute_sync(script, "get_version")
            except Exception:
                pass

    try:
        await asyncio.to_thread(_do)
    except Exception:
        return

# Models
class ScriptRequest(BaseModel):
    script: str
    func: str
    args: List[Any] = []
    kwargs: Dict[str, Any] = {}

class InstallRequest(BaseModel):
    pkg_name: str

# Endpoints

@localPkgsApp.get("/check_env")
async def check_env():
    try:
        proc = await asyncio.create_subprocess_exec(
            "python", "--version",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode == 0:
            version = stdout.decode().strip() or stderr.decode().strip()
            return Resp.ok(version)
        else:
            return Resp.fail("Python not found or error checking version")
    except FileNotFoundError:
        return Resp.fail("Python executable not found in PATH")

@localPkgsApp.get("/packages")
async def get_packages():
    csv_path = get_pkgs_csv_path()
    if not os.path.exists(csv_path):
        return Resp.fail("Configuration file not found")

    required_pkgs = []
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            required_pkgs = list(reader)
    except Exception as e:
        return Resp.fail(f"Failed to read config: {str(e)}")

    # Get installed packages
    installed_pkgs = {}
    try:
        proc = await asyncio.create_subprocess_exec(
            "pip", "list", "--format=json",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode == 0:
            pkgs = json.loads(stdout.decode())
            for p in pkgs:
                installed_pkgs[p['name'].lower()] = p['version']
    except Exception as e:
        return Resp.fail(f"Failed to list installed packages: {str(e)}")

    result = []
    for req in required_pkgs:
        name = req['name']
        name_lower = name.lower()
        current_version = installed_pkgs.get(name_lower)
        
        status = "missing"
        if current_version:
            status = "installed"
            # Check version
            min_ver = req.get('min_version')
            max_ver = req.get('max_version')
            
            try:
                parsed_current = parse_version(current_version)
                if min_ver and parsed_current < parse_version(min_ver):
                    status = "outdated"
                if max_ver and parsed_current > parse_version(max_ver):
                    status = "incompatible"
            except:
                pass # Version parsing error, assume compatible or handle differently

        result.append({
            **req,
            "current_version": current_version,
            "status": status
        })

    return Resp.ok(result)

@localPkgsApp.post("/install")
async def install_package(req: InstallRequest):
    csv_path = get_pkgs_csv_path()
    install_cmd = None
    
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                if row['name'] == req.pkg_name:
                    install_cmd = row['install_cmd']
                    break
    except Exception as e:
        return Resp.fail(f"Failed to read config: {str(e)}")

    if not install_cmd:
        return Resp.fail(f"Package {req.pkg_name} not found in config")

    # Run install command
    # Note: This runs synchronously and waits for completion. 
    # For a better UX, this should stream logs or run in background.
    # But for v1, we just return the output.
    try:
        proc = await asyncio.create_subprocess_shell(
            install_cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await proc.communicate()
        
        if proc.returncode == 0:
            return Resp.ok({"output": stdout.decode()})
        else:
            return Resp.fail(f"Installation failed: {stderr.decode()}")
    except Exception as e:
        return Resp.fail(f"Execution failed: {str(e)}")

@localPkgsApp.post("/run_script")
async def run_script_endpoint(req: ScriptRequest):
    result = await resident_process.execute(req.script, req.func, req.args, req.kwargs)
    if result.get("status") == "success":
        return Resp.ok(result.get("result"))
    else:
        return Resp.fail(result.get("error", "Unknown error"))

@localPkgsApp.on_event("startup")
async def startup_event():
    # Start the resident process in background
    asyncio.create_task(resident_process.start())
    asyncio.create_task(_warmup_resident_process())

@localPkgsApp.on_event("shutdown")
async def shutdown_event():
    await resident_process.stop()

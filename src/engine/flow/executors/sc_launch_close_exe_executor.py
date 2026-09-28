import subprocess
import psutil
import time
import os
import json
import sys
import asyncio
import shlex
from typing import List, Dict, Any, TYPE_CHECKING, Optional

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ScLaunchCloseExeNode


class ScLaunchCloseExeExecutor(BaseNodeExecutor):
    """启动/关闭程序节点执行器"""
    
    @property
    def node_type(self) -> str:
        return "scLaunchCloseExe"

    async def execute(self, node: "ScLaunchCloseExeNode",
                      context: ExecutionContext) -> NodeExecutionResult:
        started_at = time.time()
        # 1. 准备输入参数 (支持变量替换)
        inputs = self.prepare_inputs(node, context)
        
        # 构建按名称索引的输入
        inputs_by_name: Dict[str, Any] = {}
        for p in getattr(node, "inParams", None) or []:
            p_id = getattr(p, "id", None)
            p_name = getattr(p, "name", None)
            if not p_name:
                continue
            if p_id is not None and p_id in inputs:
                inputs_by_name[str(p_name)] = inputs[p_id]
                continue
        
        # 优先使用输入参数中的值，否则使用节点配置值
        exe_path = inputs_by_name.get("exePath", node.exePath)
        args = inputs_by_name.get("args", node.args or [])

        render_scope: Dict[str, Any] = {}
        render_scope.update({k: v for k, v in inputs.items() if isinstance(k, str)})
        render_scope.update(inputs_by_name)

        def render_str(template: Any) -> Any:
            if not isinstance(template, str) or "$" not in template:
                return template
            s = template
            sorted_keys = sorted(render_scope.keys(), key=len, reverse=True)
            for key in sorted_keys:
                val = render_scope.get(key)
                if val is None or not isinstance(val, (str, int, float, bool)):
                    continue
                placeholder = f"${key}"
                if placeholder in s:
                    s = s.replace(placeholder, str(val))
            return s

        exe_path = render_str(exe_path)
        
        # 处理 args 可能为 JSON 字符串的情况
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except:
                # 如果无法解析为 JSON，则视为单个参数
                pass
        
        if not isinstance(args, list):
            args = [args] if args is not None else []
        args = [render_str(a) for a in args]

        run_type = node.runType
        delay = node.delayAfterAction or 0

        log_inputs = {
            "runType": run_type,
            "exePath": exe_path,
            "args": args,
            "delayAfterAction": delay,
            **inputs,
        }

        result = {}
        try:
            if run_type == "start":
                # 启动程序
                start_info = await self._run_blocking(self._start_exe, str(exe_path), args)
                pid = int(start_info.get("pid") or 0)
                log_inputs["launchInfo"] = start_info
                result = {
                    "success": True,
                    **start_info,
                    "message": f"Started {exe_path}" + (f" (PID: {pid})" if pid else ""),
                }
            elif run_type == "close":
                # 关闭程序
                count = await self._run_blocking(self._close_exe, str(exe_path))
                log_inputs["closeCount"] = count
                result = {"success": True, "count": count, "message": f"Closed {count} instances of {os.path.basename(str(exe_path))}"}
            else:
                raise ValueError(i18n_t("errors.unknown_runtype", detail=run_type))

            # 等待指定时间
            if delay > 0:
                await asyncio.sleep(delay / 1000.0)

            self._add_time_used(result, node, int((time.time() - started_at) * 1000))
            outputs = self.build_outputs(node, result)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )

        except Exception as e:
            time_used_ms = int((time.time() - started_at) * 1000)
            handled = self.handle_error(e, node, context, log_inputs)
            raw = dict(handled.outputs or {})
            self._add_time_used(raw, node, time_used_ms)
            handled.outputs = self.build_outputs(node, raw) if getattr(node, "outParams", None) else raw
            return handled

    @staticmethod
    async def _run_blocking(func: Any, *args: Any) -> Any:
        try:
            to_thread = getattr(asyncio, "to_thread", None)
            if callable(to_thread):
                return await to_thread(func, *args)
            loop = asyncio.get_running_loop()
            return await loop.run_in_executor(None, lambda: func(*args))
        except RuntimeError:
            return func(*args)

    @staticmethod
    def _add_time_used(result: Dict[str, Any], node: Any, time_used_ms: int) -> None:
        result["time_used(ms)"] = int(time_used_ms)
        for p in getattr(node, "outParams", None) or []:
            name = str(getattr(p, "name", "") or "").strip()
            if name != "time_used(ms)":
                continue
            pid = getattr(p, "id", None)
            if pid is None:
                continue
            if pid not in result:
                result[pid] = int(time_used_ms)

    def _start_exe(self, path: str, args: List[Any]) -> Dict[str, Any]:
        launched_at = time.time()
        exe_part, inline_args = self._split_exe_and_inline_args(path)
        exe_path = self._normalize_exe_path(exe_part)
        if not exe_path:
            raise ValueError(i18n_t("errors.executable_path_is_required"))
        if not os.path.exists(exe_path):
            raise FileNotFoundError(f"Executable not found: {exe_path}")

        cmd_args = [str(a) for a in (inline_args or []) if a is not None]
        cmd_args.extend([str(a) for a in (args or []) if a is not None])
        cwd = os.path.dirname(exe_path) or None
        exe_dir = cwd

        result: Dict[str, Any] = {
            "pid": 0,
            "launchMethod": None,
            "launchedAt": launched_at,
            "exePathResolved": exe_path,
        }

        if sys.platform == "win32":
            # 如果是 exe 文件，为了能设置 cwd，跳过 os.startfile，使用后面的 ShellExecute 或 Popen
            is_exe = exe_path.lower().endswith(".exe")
            if not cmd_args and not is_exe:
                try:
                    os.startfile(exe_path)
                    result["launchMethod"] = "osStartfile"
                    time.sleep(0.4)
                    discovered0 = self._discover_spawned_process(
                        exe_path=exe_path,
                        exe_dir=exe_dir,
                        launched_at=launched_at,
                        parent_pid=0,
                    )
                    result.update(discovered0)
                    return result
                except Exception as e:
                    result["osStartfileError"] = str(e)
            
            # 这里之前的逻辑有问题，如果 pid 存在但进程退出，我们没有真正 fallthrough 到 Popen
            # 因为 creationflags 变量在 if 块外面初始化，但是代码结构可能导致 Popen 块不可达
            # 让我们重构一下
            
            try:
                pid = self._start_exe_shell_execute(exe_path, cmd_args, cwd)
                if pid:
                    result["pid"] = int(pid)
                    result["launchMethod"] = "shellExecute"
            except Exception as e:
                result["shellExecuteError"] = str(e)

            should_try_popen = True
            if int(result.get("pid") or 0) > 0:
                time.sleep(0.5)
                pid_val = int(result.get("pid") or 0)
                result["pidRunning"] = bool(pid_val and psutil.pid_exists(pid_val))
                discovered = self._discover_spawned_process(
                    exe_path=exe_path,
                    exe_dir=exe_dir,
                    launched_at=launched_at,
                    parent_pid=pid_val,
                )
                result.update(discovered)
                
                # Only return if process is still running or we found a spawned child process
                if result.get("pidRunning") or result.get("discoveredPid"):
                    return result
                else:
                    should_try_popen = True

            if should_try_popen:
                creationflags = 0
                if hasattr(subprocess, "DETACHED_PROCESS"):
                    creationflags |= int(subprocess.DETACHED_PROCESS)
                if hasattr(subprocess, "CREATE_NEW_PROCESS_GROUP"):
                    creationflags |= int(subprocess.CREATE_NEW_PROCESS_GROUP)
                if hasattr(subprocess, "CREATE_NO_WINDOW"):
                    creationflags |= int(subprocess.CREATE_NO_WINDOW)

                try:
                    process = subprocess.Popen(
                        [exe_path, *cmd_args],
                        cwd=cwd,
                        stdin=subprocess.DEVNULL,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        creationflags=creationflags,
                    )
                    result["pid"] = int(process.pid or 0)
                    result["launchMethod"] = "subprocessPopen"
                except Exception as e:
                    result["subprocessError"] = str(e)

            time.sleep(0.2)
            pid_val = int(result.get("pid") or 0)
            result["pidRunning"] = bool(pid_val and psutil.pid_exists(pid_val))
            discovered = self._discover_spawned_process(
                exe_path=exe_path,
                exe_dir=exe_dir,
                launched_at=launched_at,
                parent_pid=pid_val,
            )
            result.update(discovered)

            if (not result.get("pidRunning")) and not discovered.get("discoveredPid"):
                try:
                    self._start_exe_cmd_start(exe_path, cmd_args, cwd)
                    result["launchMethod"] = "cmdStart"
                    time.sleep(0.4)
                    discovered2 = self._discover_spawned_process(
                        exe_path=exe_path,
                        exe_dir=exe_dir,
                        launched_at=launched_at,
                        parent_pid=0,
                    )
                    result.update(discovered2)
                except Exception as e:
                    result["cmdStartError"] = str(e)

            return result

        process = subprocess.Popen(
            [exe_path, *cmd_args],
            cwd=cwd,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        result["pid"] = int(process.pid or 0)
        result["launchMethod"] = "subprocessPopen"
        time.sleep(0.1)
        pid_val = int(result.get("pid") or 0)
        result["pidRunning"] = bool(pid_val and psutil.pid_exists(pid_val))
        return result

    @staticmethod
    def _normalize_exe_path(path: str) -> str:
        p = str(path or "").strip()
        if len(p) >= 2 and p[0] == '"' and p[-1] == '"':
            p = p[1:-1]
        p = os.path.expandvars(p)
        p = os.path.expanduser(p)
        p = os.path.normpath(p)
        return p

    @staticmethod
    def _split_exe_and_inline_args(raw: str) -> tuple[str, List[str]]:
        s = str(raw or "").strip()
        if not s:
            return "", []

        s_l = s.lower()
        exe_idx = s_l.find(".exe")
        if exe_idx == -1:
            return s, []

        exe_end = exe_idx + 4
        exe_part = s[:exe_end].strip()
        rest = s[exe_end:].strip()
        if not rest:
            return exe_part, []

        try:
            return exe_part, shlex.split(rest, posix=False)
        except Exception:
            return exe_part, [rest]

    @staticmethod
    def _start_exe_shell_execute(exe_path: str, args: List[str], cwd: Optional[str]) -> int:
        import ctypes
        from ctypes import wintypes

        class SHELLEXECUTEINFOW(ctypes.Structure):
            _fields_ = [
                ("cbSize", wintypes.DWORD),
                ("fMask", wintypes.ULONG),
                ("hwnd", wintypes.HWND),
                ("lpVerb", wintypes.LPCWSTR),
                ("lpFile", wintypes.LPCWSTR),
                ("lpParameters", wintypes.LPCWSTR),
                ("lpDirectory", wintypes.LPCWSTR),
                ("nShow", ctypes.c_int),
                ("hInstApp", wintypes.HINSTANCE),
                ("lpIDList", wintypes.LPVOID),
                ("lpClass", wintypes.LPCWSTR),
                ("hkeyClass", wintypes.HKEY),
                ("dwHotKey", wintypes.DWORD),
                ("hIcon", wintypes.HANDLE),
                ("hProcess", wintypes.HANDLE),
            ]

        SEE_MASK_NOCLOSEPROCESS = 0x00000040
        SW_SHOWNORMAL = 1

        params = subprocess.list2cmdline(args) if args else None
        sei = SHELLEXECUTEINFOW()
        sei.cbSize = ctypes.sizeof(SHELLEXECUTEINFOW)
        sei.fMask = SEE_MASK_NOCLOSEPROCESS
        sei.hwnd = None
        sei.lpVerb = "open"
        sei.lpFile = exe_path
        sei.lpParameters = params
        sei.lpDirectory = cwd
        sei.nShow = SW_SHOWNORMAL
        ok = ctypes.windll.shell32.ShellExecuteExW(ctypes.byref(sei))
        if not ok:
            raise ctypes.WinError()

        pid = 0
        if sei.hProcess:
            try:
                pid = int(ctypes.windll.kernel32.GetProcessId(sei.hProcess) or 0)
            finally:
                ctypes.windll.kernel32.CloseHandle(sei.hProcess)
        return pid

    @staticmethod
    def _start_exe_cmd_start(exe_path: str, args: List[str], cwd: Optional[str]) -> None:
        quoted_exe = f"\"{exe_path}\""
        arg_str = subprocess.list2cmdline(args) if args else ""
        cmd = f'start "" {quoted_exe}'
        if arg_str:
            cmd = f"{cmd} {arg_str}"

        creationflags = 0
        if hasattr(subprocess, "DETACHED_PROCESS"):
            creationflags |= int(subprocess.DETACHED_PROCESS)
        if hasattr(subprocess, "CREATE_NEW_PROCESS_GROUP"):
            creationflags |= int(subprocess.CREATE_NEW_PROCESS_GROUP)
        if hasattr(subprocess, "CREATE_NO_WINDOW"):
            creationflags |= int(subprocess.CREATE_NO_WINDOW)

        subprocess.Popen(
            ["cmd.exe", "/c", cmd],
            cwd=cwd,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )

    def _discover_spawned_process(
        self,
        exe_path: str,
        exe_dir: Optional[str],
        launched_at: float,
        parent_pid: int,
    ) -> Dict[str, Any]:
        try:
            exe_path_l = str(exe_path or "").lower()
            exe_dir_l = str(exe_dir or "").lower()
            cutoff = float(launched_at) - 0.5

            best: Optional[Dict[str, Any]] = None
            best_ct: float = 0.0

            for proc in psutil.process_iter(["pid", "ppid", "create_time", "exe", "name"]):
                try:
                    info = proc.info or {}
                    ct = float(info.get("create_time") or 0.0)
                    if ct and ct < cutoff:
                        continue

                    ppid = int(info.get("ppid") or 0)
                    exe = info.get("exe") or ""
                    exe_l = str(exe).lower()

                    same_exe = bool(exe_l and exe_path_l and exe_l == exe_path_l)
                    
                    # Handle exe_dir_l ending with slash/backslash safely
                    dir_prefix = exe_dir_l.rstrip("\\/") + "\\"
                    same_dir = bool(exe_l and exe_dir_l and exe_l.startswith(dir_prefix))
                    
                    is_child = bool(parent_pid and ppid == parent_pid)

                    if not (same_exe or same_dir or is_child):
                        continue

                    if best is None or (ct and ct > best_ct):
                        best = {
                            "discoveredPid": int(info.get("pid") or 0),
                            "discoveredPpid": ppid,
                            "discoveredExe": exe,
                            "discoveredName": info.get("name"),
                            "discoveredCreateTime": ct,
                        }
                        best_ct = ct
                except Exception:
                    # Ignore any error processing a single process
                    continue
            
            return best or {}
        except Exception as e:
            print(f"DEBUG: _discover_spawned_process failed: {e}")
            return {}

    def _close_exe(self, path: str) -> int:
        if not path:
             raise ValueError(i18n_t("errors.executable_path_is_required"))

        exe_part, _inline_args = self._split_exe_and_inline_args(path)
        exe_path = self._normalize_exe_path(exe_part)
        exe_path_l = str(exe_path or "").lower()
        target_name = os.path.basename(exe_path_l)
        root_dir = os.path.dirname(exe_path_l).rstrip("\\/")
        root_prefix = (root_dir + "\\") if root_dir else ""

        extra_names: set[str] = set()
        if target_name == "ksolaunch.exe" or ("wps" in root_dir and target_name.endswith(".exe")):
            extra_names.update(
                {
                    "wps.exe",
                    "et.exe",
                    "wpp.exe",
                    "wpspdf.exe",
                    "wpscloudsvr.exe",
                    "wpscenter.exe",
                    "wpsupdate.exe",
                    "wpsoffice.exe",
                }
            )

        kill_pids: List[int] = []
        candidates: List[Dict[str, Any]] = []
        for proc in psutil.process_iter(["pid", "name", "exe"]):
            try:
                info = proc.info or {}
                pid = int(info.get("pid") or 0)
                if pid <= 4 or pid == os.getpid():
                    continue

                proc_name_l = str(info.get("name") or "").lower()
                proc_exe_l = str(info.get("exe") or "").lower()

                candidates.append(
                    {"pid": pid, "name": proc_name_l, "exe": proc_exe_l}
                )
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
            except Exception:
                continue

        for c in candidates:
            proc_exe_l = c.get("exe") or ""
            proc_name_l = c.get("name") or ""
            if proc_exe_l and exe_path_l and proc_exe_l == exe_path_l:
                kill_pids.append(int(c["pid"]))
                continue
            if proc_name_l and target_name and proc_name_l == target_name:
                kill_pids.append(int(c["pid"]))
                continue
            if proc_name_l and proc_name_l in extra_names:
                kill_pids.append(int(c["pid"]))
                continue

        if not kill_pids and root_prefix:
            for c in candidates:
                proc_exe_l = c.get("exe") or ""
                if proc_exe_l.startswith(root_prefix):
                    kill_pids.append(int(c["pid"]))

        count = 0
        for pid in kill_pids:
            try:
                p = psutil.Process(pid)
                try:
                    p.terminate()
                    p.wait(timeout=1.0)
                except Exception:
                    pass
                if p.is_running():
                    try:
                        p.kill()
                    except Exception:
                        pass
                count += 1
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue

        return count

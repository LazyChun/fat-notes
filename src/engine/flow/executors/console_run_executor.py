import asyncio
from typing import Any, Dict, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import NodeExecutionResult, ExecutionStatus
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ConsoleRunNode


_MAX_OUTPUT_CHARS = 20000


def _truncate(value: Any, max_chars: int) -> Any:
    if not isinstance(value, str):
        return value
    if max_chars <= 0:
        return ""
    if len(value) <= max_chars:
        return value
    return value[:max_chars] + "\n...(truncated)"


class ConsoleRunExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "consoleRun"

    async def execute(
        self,
        node: "ConsoleRunNode",
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        proc: Optional[asyncio.subprocess.Process] = None
        try:
            inputs = self.prepare_inputs(node, context)

            inputs_by_name: Dict[str, Any] = {}
            for p in getattr(node, "inParams", None) or []:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if not p_name:
                    continue
                if p_id is not None and p_id in inputs:
                    inputs_by_name[str(p_name).strip()] = inputs[p_id]
                
                # Also support resolving by name directly if available in context variables
                # This is crucial for dollar variable references like $input
                if p_name and str(p_name).strip() not in inputs_by_name:
                    val = context.variables.get(str(p_name).strip())
                    if val is not None:
                        inputs_by_name[str(p_name).strip()] = val

            raw_command = inputs_by_name.get("command", getattr(node, "command", ""))
            resolved_command = raw_command
            if isinstance(raw_command, str):
                replaced_command = raw_command
                for name, value in inputs_by_name.items():
                    pattern = f"${name}"
                    if pattern in replaced_command:
                        replaced_command = replaced_command.replace(
                            pattern, "" if value is None else str(value)
                        )

                resolved = context.resolve_value(replaced_command)
                if resolved is None and replaced_command != raw_command:
                    resolved_command = replaced_command
                else:
                    resolved_command = resolved
                             
            cmd = str(resolved_command or "").strip()
            if not cmd:
                raise ValueError(i18n_t("errors.command_is_required"))

            try:
                proc = await asyncio.create_subprocess_shell(
                    cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    stdin=asyncio.subprocess.DEVNULL,
                )
                stdout_b, stderr_b = await proc.communicate()
            except (NotImplementedError, RuntimeError):
                # Fallback for event loops that don't support subprocesses (e.g. SelectorEventLoop on Windows)
                # We use a thread with standard subprocess.run which doesn't depend on the event loop
                import subprocess
                
                def _run_sync():
                    return subprocess.run(
                        cmd,
                        shell=True,
                        capture_output=True,
                        stdin=subprocess.DEVNULL
                    )
                
                loop = asyncio.get_running_loop()
                # Run in executor to avoid blocking the event loop
                proc_result = await loop.run_in_executor(None, _run_sync)
                stdout_b = proc_result.stdout
                stderr_b = proc_result.stderr
                # Mock a proc object for returncode
                class MockProc:
                    pass
                proc = MockProc()
                proc.returncode = proc_result.returncode
            except Exception as e:
                raise RuntimeError(i18n_t("errors.failed_to_execute_command", detail=cmd, extra=str(e))) from e

            stdout = (stdout_b or b"").decode(errors="ignore")
            stderr = (stderr_b or b"").decode(errors="ignore")
            result = {
                "exitCode": int(proc.returncode or 0),
                "stdout": _truncate(stdout, _MAX_OUTPUT_CHARS),
                "stderr": _truncate(stderr, _MAX_OUTPUT_CHARS),
            }

            delay_after_action_raw = getattr(node, "delayAfterAction", 0)
            delay_after_action_v = (
                context.resolve_value(delay_after_action_raw)
                if isinstance(delay_after_action_raw, str)
                else delay_after_action_raw
            )
            delay_after_action_ms = int(delay_after_action_v or 0)
            delay_after_action_ms = max(0, delay_after_action_ms)
            if delay_after_action_ms > 0:
                await asyncio.sleep(delay_after_action_ms / 1000.0)

            cleaned_inputs = inputs.copy()
            for p in getattr(node, "inParams", None) or []:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if p_id and p_name and p_id in cleaned_inputs:
                    del cleaned_inputs[p_id]

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=self.build_outputs(node, result),
                inputs={"command": cmd, "delayAfterAction": delay_after_action_ms, **cleaned_inputs},
            )
        except asyncio.CancelledError:
            if proc is not None and proc.returncode is None:
                try:
                    proc.terminate()
                    await asyncio.wait_for(proc.wait(), timeout=1)
                except Exception:
                    try:
                        proc.kill()
                    except Exception:
                        pass
            raise
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

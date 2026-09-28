import asyncio
import platform
import subprocess
from typing import Any, Dict, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ScComputerNode


class ScComputerExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scComputer"

    def validate(self, node: "ScComputerNode") -> ValidationResult:
        errors = []

        action = str(getattr(node, "computerAction", "") or "").strip()
        if action not in {"shutdown", "restart", "logoff", "sleep"}:
            errors.append(f"Unsupported computerAction: {action}")

        raw_delay = getattr(node, "delayAfterAction", 0)
        try:
            delay_val = int(raw_delay or 0)
        except Exception:
            delay_val = None
            errors.append(f"Invalid delayAfterAction: {raw_delay}")

        if delay_val is not None and delay_val < 0:
            errors.append("ScComputerNode.delayAfterAction must be >= 0")

        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "ScComputerNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {
            "computerAction": getattr(node, "computerAction", None),
            "delayAfterAction": getattr(node, "delayAfterAction", None),
        }

        try:
            action = context.resolve_value(getattr(node, "computerAction", None))
            action = str(action or "").strip()
            delay_val = context.resolve_value(getattr(node, "delayAfterAction", 0))
            delay_ms = int(delay_val or 0)

            if delay_ms < 0:
                raise ValueError(i18n_t("errors.sccomputernode_delayafteraction_must_be_0"))

            self._perform_action(action)

            if delay_ms > 0:
                await asyncio.sleep(delay_ms / 1000.0)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={},
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    @staticmethod
    def _perform_action(action: str) -> None:
        system = platform.system()

        if system == "Windows":
            if action == "shutdown":
                subprocess.run(["shutdown", "/s", "/t", "0"], check=True)
                return
            if action == "restart":
                subprocess.run(["shutdown", "/r", "/t", "0"], check=True)
                return
            if action == "logoff":
                subprocess.run(["shutdown", "/l"], check=True)
                return
            if action == "sleep":
                subprocess.run(
                    ["rundll32.exe", "powrprof.dll,SetSuspendState", "0,1,0"],
                    check=True,
                )
                return
            raise ValueError(i18n_t("errors.unsupported_action", detail=action))

        if system == "Linux":
            if action == "shutdown":
                subprocess.run(["shutdown", "-h", "now"], check=True)
                return
            if action == "restart":
                subprocess.run(["reboot"], check=True)
                return
            if action == "sleep":
                subprocess.run(["systemctl", "suspend"], check=True)
                return
            raise ValueError(i18n_t("errors.unsupported_action", detail=action))

        if system == "Darwin":
            if action == "shutdown":
                subprocess.run(
                    ["osascript", "-e", 'tell application "System Events" to shut down'],
                    check=True,
                )
                return
            if action == "restart":
                subprocess.run(
                    ["osascript", "-e", 'tell application "System Events" to restart'],
                    check=True,
                )
                return
            if action == "logoff":
                subprocess.run(
                    ["osascript", "-e", 'tell application "System Events" to log out'],
                    check=True,
                )
                return
            if action == "sleep":
                subprocess.run(["pmset", "sleepnow"], check=True)
                return
            raise ValueError(i18n_t("errors.unsupported_action", detail=action))

        raise ValueError(i18n_t("errors.unsupported_system", detail=system))


from __future__ import annotations

import json
import os
import re
import time
from typing import Any, Dict, Optional, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import LogNode


_DOLLAR_VAR_PATTERN = re.compile(r"\$([A-Za-z_][A-Za-z0-9_]*)")


def _replace_dollar_vars(text: str, vars_by_name: Dict[str, Any]) -> str:
    if not text or "$" not in text or not vars_by_name:
        return text

    def _repl(match: re.Match) -> str:
        key = match.group(1)
        if key not in vars_by_name:
            return match.group(0)
        val = vars_by_name.get(key)
        return "" if val is None else str(val)

    return _DOLLAR_VAR_PATTERN.sub(_repl, text)


def _normalize_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _compute_log_file_path(raw_path: str, log_name: str, fallback_name: str) -> str:
    path = (raw_path or "").strip()
    if not path:
        return ""

    is_dir_like = path.endswith("/") or path.endswith("\\")
    if not is_dir_like and os.path.isdir(path):
        is_dir_like = True

    base_name = (log_name or "").strip() or (fallback_name or "").strip() or "log"
    if is_dir_like or not os.path.splitext(path)[1]:
        dir_path = path.rstrip("/\\")
        return os.path.join(dir_path, f"{base_name}.log")

    return path


class LogExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "log"

    async def execute(self, node: "LogNode", context: ExecutionContext) -> NodeExecutionResult:
        resolved_inputs: Dict[str, Any] = {}
        log_inputs: Dict[str, Any] = {}
        try:
            resolved_inputs = self.prepare_inputs(node, context)

            inputs_by_name: Dict[str, Any] = {}
            in_params = getattr(node, "inParams", None) or []
            for p in in_params:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if not p_id or not p_name:
                    continue
                if p_id in resolved_inputs:
                    inputs_by_name[str(p_name)] = resolved_inputs[p_id]

            inputs_by_name.setdefault(
                "LOG_TIME", time.strftime("%Y-%m-%d %H:%M:%S", time.localtime())
            )

            def render_str(value: Any) -> str:
                if value is None:
                    return ""
                if not isinstance(value, str):
                    value = str(value)
                replaced = _replace_dollar_vars(value, inputs_by_name)
                resolved = context.resolve_value(replaced)
                return _normalize_text(resolved)

            log_name = render_str(getattr(node, "logName", None))
            log_content = render_str(getattr(node, "logContent", None))
            log_file_path = render_str(getattr(node, "logFilePath", None))

            log_line = log_content
            if log_name:
                log_line = f"{log_content}"

            outputs = self.build_outputs(node, {"output": log_line})

            logs = [log_line]
            if log_file_path:
                file_path = _compute_log_file_path(
                    log_file_path, log_name, getattr(node, "name", None) or getattr(node, "id", None)
                )
                if file_path:
                    dir_path = os.path.dirname(file_path)
                    if dir_path:
                        os.makedirs(dir_path, exist_ok=True)
                    with open(file_path, "a", encoding="utf-8") as f:
                        f.write(log_line + "\n")
                    logs.append(f"write: {file_path}")

            log_inputs = dict(inputs_by_name) if inputs_by_name else dict(resolved_inputs)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
                logs=logs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs or resolved_inputs)

import asyncio
import os
import sys
import subprocess
from typing import TYPE_CHECKING, Optional

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ScOpenFileNode

class ScOpenFileExecutor(BaseNodeExecutor):
    """打开文件节点执行器"""
    
    @property
    def node_type(self) -> str:
        return "scOpenFile"

    async def execute(self, node: 'ScOpenFileNode', context: ExecutionContext) -> NodeExecutionResult:
        # 1. 解析参数 (支持变量引用)
        file_path = context.resolve_value(node.filePath)
        open_type = node.openType
        custom_open_type = context.resolve_value(node.customOpenType)
        delay = node.delayAfterAction

        try:
            # 2. 检查文件是否存在
            if not file_path:
                 raise ValueError(i18n_t("errors.file_path_is_required"))
                 
            file_path = str(file_path)
            
            if not os.path.exists(file_path):
                raise FileNotFoundError(f"File not found: {file_path}")

            # 3. 执行打开操作
            if open_type == "default":
                if sys.platform == 'win32':
                    os.startfile(file_path)
                elif sys.platform == 'darwin':
                    subprocess.call(['open', file_path])
                else:
                    subprocess.call(['xdg-open', file_path])
            elif open_type == "custom":
                # 自定义方式，例如: notepad.exe file.txt
                # 或者传入参数: chrome.exe --incognito url
                if custom_open_type:
                    cmd = f"{custom_open_type} \"{file_path}\""
                    subprocess.Popen(cmd, shell=True)
                else:
                     # fallback to default
                     if sys.platform == 'win32':
                        os.startfile(file_path)

            # 4. 等待指定时间
            if delay > 0:
                await asyncio.sleep(delay / 1000.0)

            return NodeExecutionResult(status=ExecutionStatus.SUCCESS)

        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                error=str(e)
            )

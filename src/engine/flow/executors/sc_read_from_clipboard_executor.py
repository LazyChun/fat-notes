import platform
import ctypes
from typing import Dict, Any, List, Optional, TYPE_CHECKING
from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import ScReadFromClipboardNode


class ScReadFromClipboardExecutor(BaseNodeExecutor):
    """读取剪切板节点执行器"""
    
    @property
    def node_type(self) -> str:
        return "scReadFromClipboard"

    async def execute(self, node: "ScReadFromClipboardNode", context: ExecutionContext) -> NodeExecutionResult:
        try:
            read_type = node.readType
            result = {}

            if read_type == "text":
                # 读取文本
                text_content = self._get_clipboard_text()
                result = {"content": text_content}
            elif read_type == "file":
                # 读取文件
                files_content = self._get_clipboard_files()
                result = {"files": files_content}
            else:
                # 默认为文本
                text_content = self._get_clipboard_text()
                result = {"content": text_content}

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=result
            )
        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                error=e
            )
    
    def _get_clipboard_text(self) -> str:
        try:
            import pyperclip
            return pyperclip.paste()
        except ImportError:
            raise ImportError("pyperclip is required for clipboard operations")

    def _get_clipboard_files(self) -> List[str]:
        if platform.system() != "Windows":
            return []
            
        try:
            # 尝试使用 ctypes 读取 Windows 剪切板中的文件列表 (CF_HDROP)
            CF_HDROP = 15
            
            user32 = ctypes.windll.user32
            kernel32 = ctypes.windll.kernel32
            shell32 = ctypes.windll.shell32
            
            # 打开剪切板
            user32.OpenClipboard(None)
            try:
                if user32.IsClipboardFormatAvailable(CF_HDROP):
                    hDrop = user32.GetClipboardData(CF_HDROP)
                    if not hDrop:
                        return []
                    
                    # 锁定全局内存
                    # 注意: GetClipboardData 返回的是内存句柄，DragQueryFile 可以直接使用这个句柄
                    # 但为了安全起见，通常我们不需要 GlobalLock 来给 DragQueryFile 用，
                    # 因为 DragQueryFile 内部会处理。
                    # 不过在 Python ctypes 中，我们传递句柄值即可。
                    
                    # 获取文件数量
                    count = shell32.DragQueryFileW(hDrop, 0xFFFFFFFF, None, 0)
                    files = []
                    
                    for i in range(count):
                        # 获取文件名长度
                        length = shell32.DragQueryFileW(hDrop, i, None, 0)
                        if length > 0:
                            # 创建缓冲区
                            buf = ctypes.create_unicode_buffer(length + 1)
                            shell32.DragQueryFileW(hDrop, i, buf, length + 1)
                            files.append(buf.value)
                    return files
            finally:
                user32.CloseClipboard()
        except Exception as e:
            # 如果出错，尝试 import win32clipboard (如果存在)
            try:
                import win32clipboard
                win32clipboard.OpenClipboard()
                try:
                    if win32clipboard.IsClipboardFormatAvailable(win32clipboard.CF_HDROP):
                        data = win32clipboard.GetClipboardData(win32clipboard.CF_HDROP)
                        return list(data)
                finally:
                    win32clipboard.CloseClipboard()
            except ImportError:
                pass
            
            # 如果都失败了，抛出异常或返回空
            print(f"Failed to read clipboard files: {e}")
            return []
        
        return []

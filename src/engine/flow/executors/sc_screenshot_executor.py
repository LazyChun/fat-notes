import platform
from typing import Optional, TYPE_CHECKING
from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext

if TYPE_CHECKING:
    from c_types.Flow import ScScreenshotNode

class ScScreenshotExecutor(BaseNodeExecutor):
    """截图节点执行器"""
    node_type = "scScreenshot"

    async def execute(self, node: "ScScreenshotNode",
                      context: ExecutionContext) -> NodeExecutionResult:
        # 1. 准备参数
        # 解析输入参数，覆盖节点配置
        inputs = self.prepare_inputs(node, context)
        
        # 优先使用 inputs 中的参数，否则使用节点配置
        save_path = inputs.get("savePath", node.savePath)
        
        # 处理 region 参数
        # inputs 中可能是 x, y, w, h 分散参数，也可能是 region 对象
        region_config = node.region
        region_x = inputs.get("x")
        region_y = inputs.get("y")
        region_w = inputs.get("w")
        region_h = inputs.get("h")
        
        # 如果 inputs 中有分散的坐标参数，优先使用
        if region_x is not None or region_y is not None or region_w is not None or region_h is not None:
            rx = int(region_x) if region_x is not None else (int(region_config.x) if region_config and region_config.x is not None else 0)
            ry = int(region_y) if region_y is not None else (int(region_config.y) if region_config and region_config.y is not None else 0)
            rw = int(region_w) if region_w is not None else (int(region_config.w) if region_config and region_config.w is not None else None)
            rh = int(region_h) if region_h is not None else (int(region_config.h) if region_config and region_config.h is not None else None)
            
            # 只有当 w 和 h 都有效时才构成有效区域
            if rw and rh:
                region_tuple = (rx, ry, rw, rh)
            else:
                region_tuple = None
        elif region_config and region_config.w and region_config.h:
             # 使用节点配置的 region
             region_tuple = (
                 int(region_config.x) if region_config.x else 0,
                 int(region_config.y) if region_config.y else 0,
                 int(region_config.w),
                 int(region_config.h)
             )
        else:
            region_tuple = None

        save_to_clipboard = inputs.get("saveToClipboard", node.saveToClipboard)
        
        try:
            # 2. 执行截图
            import pyautogui
            
            # pyautogui.screenshot() returns a PIL Image object
            img = pyautogui.screenshot(region=region_tuple)
            
            # 3. 保存文件
            final_path = ""
            if save_path:
                img.save(save_path)
                final_path = save_path
                
            # 4. 保存到剪贴板
            if save_to_clipboard:
                self._copy_image_to_clipboard(img)

            # 5. 构建输出
            outputs = {"filePath": final_path}
            
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs
            )
        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                error=e
            )

    def _copy_image_to_clipboard(self, image):
        if platform.system() == "Windows":
            try:
                import win32clipboard
                from io import BytesIO
                
                output = BytesIO()
                image.convert("RGB").save(output, "BMP")
                data = output.getvalue()[14:]
                output.close()
                
                win32clipboard.OpenClipboard()
                win32clipboard.EmptyClipboard()
                win32clipboard.SetClipboardData(win32clipboard.CF_DIB, data)
                win32clipboard.CloseClipboard()
            except ImportError:
                # 尝试使用其他方法或者忽略
                pass
            except Exception as e:
                # 记录错误但不中断流程
                print(f"Failed to copy to clipboard: {e}")
        else:
            # Linux/Mac 实现 (暂略，根据需求)
            pass

import asyncio
import os
import time
from typing import Any, Dict, Optional, Tuple, TYPE_CHECKING

try:
    import pyautogui
except ImportError:
    pyautogui = None

try:
    from PIL import Image
except ImportError:
    Image = None

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from services import configService, fileService

if TYPE_CHECKING:
    from c_types.Flow import ScFindImgNode


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _to_int(value: Any, default: int) -> int:
    if value is None or isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


def _to_float(value: Any, default: float) -> float:
    if value is None or isinstance(value, bool):
        return default
    try:
        return float(value)
    except Exception:
        return default


def _get_region_value(region: Any, key: str) -> Any:
    if region is None:
        return None
    if isinstance(region, dict):
        return region.get(key)
    return getattr(region, key, None)


class ScFindImgExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scFindImg"

    async def execute(self, node: "ScFindImgNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            if not pyautogui:
                raise ImportError("PyAutoGUI is required for screen operations")
            if not Image:
                raise ImportError("Pillow is required for image operations")

            image_path_raw = inputs.get("imagePath", getattr(node, "imagePath", None))
            image_path = _norm_str(
                context.resolve_value(image_path_raw) if isinstance(image_path_raw, str) else image_path_raw
            )

            image_ref_key_raw = inputs.get("imageRefKey", getattr(node, "imageRefKey", None))
            image_ref_key = _norm_str(
                context.resolve_value(image_ref_key_raw) if isinstance(image_ref_key_raw, str) else image_ref_key_raw
            )

            resolved_path: Optional[str] = None
            if image_path:
                resolved_path = self._resolve_image_path(image_path)
                if not resolved_path:
                    raise FileNotFoundError(f"Image not found: {image_path}")
            elif image_ref_key:
                resolved_path = self._resolve_image_ref_key(image_ref_key)
                if not resolved_path:
                    raise FileNotFoundError(f"Image not found by refKey: {image_ref_key}")
            else:
                raise ValueError("imagePath or imageRefKey is required")

            region_raw = inputs.get("region", getattr(node, "region", None))
            similarity_raw = inputs.get("similarity", getattr(node, "similarity", 0.6))
            find_type = _norm_str(inputs.get("findType", getattr(node, "findType", "repeat"))).lower() or "repeat"
            repeat_count = _to_int(inputs.get("repeatCount", getattr(node, "repeatCount", 1)), 1)
            interval_ms = _to_int(inputs.get("interval", getattr(node, "interval", 200)), 200)
            timeout_s = _to_float(inputs.get("timeout", getattr(node, "timeout", 60)), 60.0)

            mouse_action = _norm_str(inputs.get("mouseAction", getattr(node, "mouseAction", "none"))).strip() or "none"
            mouse_pos_in_region = _norm_str(inputs.get("mousePosInRegion", getattr(node, "mousePosInRegion", "center"))).strip() or "center"
            offset_x = _to_int(inputs.get("offsetX", getattr(node, "offsetX", 0)), 0)
            offset_y = _to_int(inputs.get("offsetY", getattr(node, "offsetY", 0)), 0)

            similarity = max(0.0, min(1.0, _to_float(similarity_raw, 0.6)))

            region = self._normalize_region(region_raw)

            needle = Image.open(resolved_path)

            start = time.time()
            found_box: Optional[Tuple[int, int, int, int]] = None

            if find_type == "loop":
                while True:
                    found_box = self._find_once(needle=needle, region=region, similarity=similarity)
                    if found_box is not None:
                        break
                    if (time.time() - start) >= timeout_s:
                        break
                    if interval_ms > 0:
                        await asyncio.sleep(interval_ms / 1000.0)
            else:
                for i in range(max(1, repeat_count)):
                    found_box = self._find_once(needle=needle, region=region, similarity=similarity)
                    if found_box is not None:
                        break
                    if interval_ms > 0 and i < repeat_count - 1:
                        await asyncio.sleep(interval_ms / 1000.0)

            if found_box is None:
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs={"found": False, "x": -1, "y": -1, "score": 0},
                    inputs=inputs,
                )

            x, y = self._compute_point_from_box(
                box=found_box,
                pos=mouse_pos_in_region,
                offset_x=offset_x,
                offset_y=offset_y,
            )

            if mouse_action != "none":
                await self._perform_mouse_action(action=mouse_action, x=x, y=y)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={"found": True, "x": int(x), "y": int(y), "score": similarity},
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _resolve_image_ref_key(self, ref_key: str) -> Optional[str]:
        k = _norm_str(ref_key)
        if not k:
            return None
        try:
            book_path = configService.get_current_opening_book()
            index_path = os.path.join(book_path, "imgs.json")
            items = fileService.read_json_to_dict(index_path, True)
        except Exception:
            items = []
        if not isinstance(items, list):
            items = []
        for item in items:
            try:
                keys_raw = str(item.get("refKeys", "") or "")
                keys = [s.strip() for s in keys_raw.split(",") if s and s.strip()]
            except Exception:
                keys = []
            if k not in keys:
                continue
            storage_folder = item.get("storageFolder") or "imgs"
            storage_name = item.get("storageName") or ""
            if not storage_name:
                continue
            storage_path = os.path.join(book_path, storage_folder, storage_name)
            if os.path.exists(storage_path) and os.path.isfile(storage_path):
                return storage_path
        return None

    def _resolve_image_path(self, image_path: str) -> Optional[str]:
        p = _norm_str(image_path)
        if not p:
            return None
        if os.path.exists(p):
            return p
        if not os.path.isabs(p):
            p2 = os.path.abspath(os.path.join(os.getcwd(), p))
            if os.path.exists(p2):
                return p2
        return None

    def _normalize_region(self, region: Any) -> Tuple[int, int, int, int]:
        screen_w, screen_h = pyautogui.size()
        x = _to_int(_get_region_value(region, "x"), 0)
        y = _to_int(_get_region_value(region, "y"), 0)
        w = _get_region_value(region, "w")
        h = _get_region_value(region, "h")
        width = _to_int(w, screen_w)
        height = _to_int(h, screen_h)

        x = max(0, min(x, screen_w - 1))
        y = max(0, min(y, screen_h - 1))
        width = max(0, min(width, screen_w - x))
        height = max(0, min(height, screen_h - y))
        return x, y, width, height

    def _find_once(
        self,
        *,
        needle,
        region: Tuple[int, int, int, int],
        similarity: float,
    ) -> Optional[Tuple[int, int, int, int]]:
        left, top, width, height = region
        if width <= 0 or height <= 0:
            return None

        haystack = pyautogui.screenshot(region=(left, top, width, height))

        box = None
        try:
            box = pyautogui.locate(needle, haystack, confidence=similarity)
        except Exception:
            try:
                box = pyautogui.locate(needle, haystack)
            except Exception:
                box = None

        if not box:
            return None

        b_left = _to_int(getattr(box, "left", None), _to_int(box[0] if isinstance(box, (list, tuple)) else None, 0))
        b_top = _to_int(getattr(box, "top", None), _to_int(box[1] if isinstance(box, (list, tuple)) else None, 0))
        b_width = _to_int(getattr(box, "width", None), _to_int(box[2] if isinstance(box, (list, tuple)) else None, 0))
        b_height = _to_int(getattr(box, "height", None), _to_int(box[3] if isinstance(box, (list, tuple)) else None, 0))
        return left + b_left, top + b_top, b_width, b_height

    def _compute_point_from_box(
        self,
        *,
        box: Tuple[int, int, int, int],
        pos: str,
        offset_x: int,
        offset_y: int,
    ) -> Tuple[int, int]:
        left, top, width, height = box
        pos = _norm_str(pos)

        if pos == "topLeft":
            x, y = left, top
        elif pos == "topRight":
            x, y = left + max(0, width - 1), top
        elif pos == "bottomLeft":
            x, y = left, top + max(0, height - 1)
        elif pos == "bottomRight":
            x, y = left + max(0, width - 1), top + max(0, height - 1)
        else:
            x, y = left + width // 2, top + height // 2

        return x + offset_x, y + offset_y

    async def _perform_mouse_action(self, *, action: str, x: int, y: int) -> None:
        a = _norm_str(action)
        if not a or a == "none":
            return

        if a == "move":
            pyautogui.moveTo(x, y)
            return

        if a == "click":
            pyautogui.click(x=x, y=y, button="left", clicks=1)
            return
        if a == "doubleClick":
            pyautogui.click(x=x, y=y, button="left", clicks=2, interval=0.1)
            return
        if a == "rightClick":
            pyautogui.click(x=x, y=y, button="right", clicks=1)
            return
        if a == "rightDoubleClick":
            pyautogui.click(x=x, y=y, button="right", clicks=2, interval=0.1)
            return
        if a == "middleClick":
            pyautogui.click(x=x, y=y, button="middle", clicks=1)
            return
        if a == "middleDoubleClick":
            pyautogui.click(x=x, y=y, button="middle", clicks=2, interval=0.1)
            return

        raise ValueError(f"Unsupported mouseAction: {a}")

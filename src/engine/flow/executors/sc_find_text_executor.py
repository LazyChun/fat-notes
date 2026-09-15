import asyncio
import time
import os
from typing import Any, Dict, Optional, Tuple, List, TYPE_CHECKING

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

if TYPE_CHECKING:
    from c_types.Flow import ScFindTextNode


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


class ScFindTextExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scFindText"

    async def execute(self, node: "ScFindTextNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)

            if not pyautogui:
                raise ImportError("PyAutoGUI is required for screen operations")
            if not Image:
                raise ImportError("Pillow is required for screen operations")

            # Parse inputs
            target_text = _norm_str(inputs.get("text", getattr(node, "text", "")))
            if not target_text:
                raise ValueError("Target text is required")

            region_raw = inputs.get("region", getattr(node, "region", None))
            lang = _norm_str(inputs.get("lang", getattr(node, "lang", "cn"))).lower() or "cn"
            similarity_raw = inputs.get("similarity", getattr(node, "similarity", 0.9))
            find_type = _norm_str(inputs.get("findType", getattr(node, "findType", "repeat"))).lower() or "repeat"
            repeat_count = _to_int(inputs.get("repeatCount", getattr(node, "repeatCount", 1)), 1)
            interval_ms = _to_int(inputs.get("interval", getattr(node, "interval", 200)), 200)
            timeout_s = _to_float(inputs.get("timeout", getattr(node, "timeout", 60)), 60.0)

            mouse_action = _norm_str(inputs.get("mouseAction", getattr(node, "mouseAction", "none"))).strip() or "none"
            mouse_pos_in_region = _norm_str(inputs.get("mousePosInRegion", getattr(node, "mousePosInRegion", "center"))).strip() or "center"
            
            # Similarity threshold (0.0 - 1.0)
            similarity = max(0.0, min(1.0, _to_float(similarity_raw, 0.9)))

            region = self._normalize_region(region_raw)
            
            start = time.time()
            found_result: Optional[Dict[str, Any]] = None

            if find_type == "loop":
                while True:
                    found_result = self._find_once(
                        text=target_text, 
                        region=region, 
                        lang=lang, 
                        similarity=similarity
                    )
                    if found_result is not None:
                        break
                    if (time.time() - start) >= timeout_s:
                        break
                    if interval_ms > 0:
                        await asyncio.sleep(interval_ms / 1000.0)
            else:
                for i in range(max(1, repeat_count)):
                    found_result = self._find_once(
                        text=target_text, 
                        region=region, 
                        lang=lang, 
                        similarity=similarity
                    )
                    if found_result is not None:
                        break
                    if interval_ms > 0 and i < repeat_count - 1:
                        await asyncio.sleep(interval_ms / 1000.0)

            if found_result is None:
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs={
                        "found": False, 
                        "x": -1, 
                        "y": -1, 
                        "text": "", 
                        "score": 0, 
                        "region": {"x": 0, "y": 0, "w": 0, "h": 0}
                    },
                    inputs=inputs,
                )

            # Calculate mouse position
            box = found_result["box"] # (left, top, width, height)
            x, y = self._compute_point_from_box(
                box=box,
                pos=mouse_pos_in_region
            )

            # Perform mouse action
            if mouse_action != "none":
                await self._perform_mouse_action(action=mouse_action, x=x, y=y)

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={
                    "found": True, 
                    "x": int(x), 
                    "y": int(y), 
                    "text": found_result["text"], 
                    "score": found_result["score"],
                    "region": {
                        "x": box[0],
                        "y": box[1],
                        "w": box[2],
                        "h": box[3]
                    }
                },
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _normalize_region(self, region: Any) -> Tuple[int, int, int, int]:
        screen_w, screen_h = pyautogui.size()
        x = _to_int(_get_region_value(region, "x"), 0)
        y = _to_int(_get_region_value(region, "y"), 0)
        w = _get_region_value(region, "w")
        h = _get_region_value(region, "h")
        
        # If w or h is not provided (None), default to full screen width/height from x/y
        width = _to_int(w, screen_w - x) if w is not None else screen_w - x
        height = _to_int(h, screen_h - y) if h is not None else screen_h - y

        x = max(0, min(x, screen_w - 1))
        y = max(0, min(y, screen_h - 1))
        width = max(0, min(width, screen_w - x))
        height = max(0, min(height, screen_h - y))
        return x, y, width, height

    def _find_once(
        self,
        *,
        text: str,
        region: Tuple[int, int, int, int],
        lang: str,
        similarity: float,
    ) -> Optional[Dict[str, Any]]:
        left, top, width, height = region
        if width <= 0 or height <= 0:
            return None

        # Take screenshot
        screenshot = pyautogui.screenshot(region=(left, top, width, height))

        import base64
        import io

        buf = io.BytesIO()
        screenshot.save(buf, format="PNG")
        image_base64 = base64.b64encode(buf.getvalue()).decode("ascii")

        ocr_lang = "ch" if lang == "cn" else lang
        ocr_result = self._run_local_script_sync(
            "paddleocr_script.py",
            "ocr_image_base64",
            kwargs={"image_base64": image_base64, "lang": ocr_lang, "use_angle_cls": True, "use_gpu": False, "cls": True},
        )

        lines = []
        if isinstance(ocr_result, dict) and isinstance(ocr_result.get("lines"), list):
            lines = ocr_result.get("lines") or []

        if not lines:
            return None

        best_match = None
        best_score = -1.0
        
        target_text_lower = text.lower()

        for line in lines:
            if not isinstance(line, dict):
                continue
            box_points = line.get("box")
            detected_text = str(line.get("text") or "")

            # Check similarity
            # Simple substring check or exact match? 
            # Design doc says "calculate similarity". 
            # For simplicity, if detected text contains target text, or vice versa, or Levenshtein distance?
            # The doc mentions "similarity threshold". PaddleOCR returns a confidence score for the detected text.
            # But the user might want to match "Login" in "Login Success".
            
            # Let's assume if target text is in detected text, we check the OCR confidence score against similarity threshold.
            # OR we check how similar the texts are.
            # Usually "similarity" in finding text nodes implies fuzzy matching of the text content.
            
            # However, the doc says "similarity: number ... 0-1 default 0.9".
            # And "Filter out results with similarity >= similarity".
            
            # Let's implement a basic text similarity check + OCR confidence check.
            # But standard OCR usage: "find this text".
            # If I look for "Save", and OCR sees "Save" with 0.99 confidence.
            # If I look for "Save", and OCR sees "Dave" with 0.90 confidence (OCR confidence), but text similarity is low.
            
            # Let's assume the user wants to find the text `text` in the screen.
            # We should look for detected text that *contains* `text` (or matches closely).
            
            # Strategy:
            # 1. detected_text vs target_text similarity.
            # 2. If similarity >= threshold, consider it a match.
            # 3. Return the one with highest similarity.
            
            # Use Python's difflib for similarity
            from difflib import SequenceMatcher
            
            # Clean text
            detected_text_clean = detected_text.strip()
            
            # Calculate text similarity
            text_sim = SequenceMatcher(None, target_text_lower, detected_text_clean.lower()).ratio()
            
            # Also consider if target is a substring of detected (common case)
            if target_text_lower in detected_text_clean.lower():
                # boost similarity if it's a substring
                text_sim = max(text_sim, 0.9) # Give it a high score but not 1.0 unless exact match
                if target_text_lower == detected_text_clean.lower():
                    text_sim = 1.0

            if text_sim >= similarity:
                if text_sim > best_score:
                    best_score = text_sim
                    
                    # Calculate bounding box relative to screen
                    # box_points is [[x1, y1], [x2, y2], [x3, y3], [x4, y4]] relative to screenshot
                    if not isinstance(box_points, list) or not box_points:
                        continue
                    xs = [p[0] for p in box_points if isinstance(p, (list, tuple)) and len(p) >= 2]
                    ys = [p[1] for p in box_points if isinstance(p, (list, tuple)) and len(p) >= 2]
                    if not xs or not ys:
                        continue
                    
                    min_x = min(xs)
                    min_y = min(ys)
                    max_x = max(xs)
                    max_y = max(ys)
                    
                    b_w = max_x - min_x
                    b_h = max_y - min_y
                    
                    best_match = {
                        "box": (left + int(min_x), top + int(min_y), int(b_w), int(b_h)),
                        "text": detected_text,
                        "score": float(text_sim) # Return match similarity, not just OCR confidence
                    }

        return best_match

    def _compute_point_from_box(
        self,
        *,
        box: Tuple[int, int, int, int],
        pos: str,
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

        return x, y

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
        
        # Additional actions mentioned in doc but maybe not standard in ScFindImg
        # Just keep these for now.
        
        raise ValueError(f"Unsupported mouseAction: {a}")

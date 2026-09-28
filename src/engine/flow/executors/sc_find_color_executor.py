import asyncio
import math
import time
from typing import TYPE_CHECKING, Dict, Iterable, List, Optional, Tuple, Union
from locales import t as i18n_t

try:
    import pyautogui
except ImportError:
    pyautogui = None

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult

if TYPE_CHECKING:
    from c_types.Flow import ScFindColorNode


Rgb = Tuple[int, int, int]


class ScFindColorExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "scFindColor"

    async def execute(self, node: "ScFindColorNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs = self.prepare_inputs(node, context)

        active = inputs.get("active", True)
        if active is False:
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs={"x": -1, "y": -1, "success": False},
                inputs=inputs,
            )

        color_raw = inputs.get("color", getattr(node, "color", None))
        similarity_raw = inputs.get("similarity", getattr(node, "similarity", 0.9))
        region_raw = inputs.get("region", getattr(node, "region", None))
        direction_raw = inputs.get("direction", getattr(node, "direction", 0))
        multi_colors_raw = inputs.get("multiColors", getattr(node, "multiColors", None))
        find_type = str(inputs.get("findType", getattr(node, "findType", "repeat")) or "repeat")
        repeat_count = int(inputs.get("repeatCount", getattr(node, "repeatCount", 1)) or 1)
        interval_ms = int(inputs.get("interval", getattr(node, "interval", 200)) or 200)
        timeout_s = float(inputs.get("timeout", getattr(node, "timeout", 60)) or 60)

        if not pyautogui:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                inputs=inputs,
                error=ImportError("PyAutoGUI is required for screen operations"),
            )

        try:
            target_color = self._parse_hex_color(color_raw)
        except Exception as e:
            return NodeExecutionResult(
                status=ExecutionStatus.FAILED,
                outputs={},
                inputs=inputs,
                error=e,
            )

        try:
            similarity = float(similarity_raw)
        except Exception:
            similarity = 0.9
        similarity = max(0.0, min(1.0, similarity))

        direction = self._normalize_direction(direction_raw)
        region = self._normalize_region(region_raw)
        multi_colors = self._parse_multi_colors(multi_colors_raw)

        start = time.time()
        found: Optional[Tuple[int, int]] = None

        if find_type == "loop":
            while True:
                found = self._find_color_in_region(
                    target_color=target_color,
                    similarity=similarity,
                    region=region,
                    direction=direction,
                    multi_colors=multi_colors,
                )
                if found is not None:
                    break
                if (time.time() - start) >= timeout_s:
                    break
                if interval_ms > 0:
                    await asyncio.sleep(interval_ms / 1000.0)
        else:
            for i in range(max(1, repeat_count)):
                found = self._find_color_in_region(
                    target_color=target_color,
                    similarity=similarity,
                    region=region,
                    direction=direction,
                    multi_colors=multi_colors,
                )
                if found is not None:
                    break
                if interval_ms > 0 and i < repeat_count - 1:
                    await asyncio.sleep(interval_ms / 1000.0)

        if found is None:
            outputs = {"x": -1, "y": -1, "success": False}
        else:
            outputs = {"x": int(found[0]), "y": int(found[1]), "success": True}

        return NodeExecutionResult(
            status=ExecutionStatus.SUCCESS,
            outputs=outputs,
            inputs=inputs,
        )

    def _find_color_in_region(
        self,
        *,
        target_color: Rgb,
        similarity: float,
        region: Tuple[int, int, int, int],
        direction: int,
        multi_colors: List[Tuple[int, int, Rgb]],
    ) -> Optional[Tuple[int, int]]:
        left, top, width, height = region
        if width <= 0 or height <= 0:
            return None

        screen_w, screen_h = pyautogui.size()
        left = max(0, min(left, screen_w - 1))
        top = max(0, min(top, screen_h - 1))
        width = max(0, min(width, screen_w - left))
        height = max(0, min(height, screen_h - top))
        if width <= 0 or height <= 0:
            return None

        img = pyautogui.screenshot(region=(left, top, width, height))
        img = img.convert("RGB")
        pixels = img.load()

        for x, y in self._iter_coords(width=width, height=height, direction=direction):
            rgb = pixels[x, y]
            if not self._match_color(rgb, target_color, similarity):
                continue

            if multi_colors:
                if not self._match_multi_colors(
                    pixels=pixels,
                    base_x=x,
                    base_y=y,
                    width=width,
                    height=height,
                    similarity=similarity,
                    rules=multi_colors,
                ):
                    continue

            return left + x, top + y

        return None

    def _match_multi_colors(
        self,
        *,
        pixels,
        base_x: int,
        base_y: int,
        width: int,
        height: int,
        similarity: float,
        rules: List[Tuple[int, int, Rgb]],
    ) -> bool:
        for dx, dy, color in rules:
            x = base_x + dx
            y = base_y + dy
            if x < 0 or y < 0 or x >= width or y >= height:
                return False
            if not self._match_color(pixels[x, y], color, similarity):
                return False
        return True

    def _iter_coords(self, *, width: int, height: int, direction: int) -> Iterable[Tuple[int, int]]:
        if direction == 1:
            for y in range(height):
                for x in range(width - 1, -1, -1):
                    yield x, y
            return
        if direction == 2:
            for y in range(height - 1, -1, -1):
                for x in range(width):
                    yield x, y
            return
        if direction == 3:
            for y in range(height - 1, -1, -1):
                for x in range(width - 1, -1, -1):
                    yield x, y
            return
        if direction == 4:
            yield from self._iter_coords_center_to_out(width=width, height=height)
            return
        if direction == 5:
            yield from self._iter_coords_out_to_center(width=width, height=height)
            return

        for y in range(height):
            for x in range(width):
                yield x, y

    def _iter_coords_center_to_out(self, *, width: int, height: int) -> Iterable[Tuple[int, int]]:
        cx = width // 2
        cy = height // 2
        max_r = max(cx, cy, (width - 1) - cx, (height - 1) - cy)

        for r in range(max_r + 1):
            for x, y in self._ring_coords(cx=cx, cy=cy, r=r):
                if 0 <= x < width and 0 <= y < height:
                    yield x, y

    def _iter_coords_out_to_center(self, *, width: int, height: int) -> Iterable[Tuple[int, int]]:
        cx = width // 2
        cy = height // 2
        max_r = max(cx, cy, (width - 1) - cx, (height - 1) - cy)

        for r in range(max_r, -1, -1):
            for x, y in self._ring_coords(cx=cx, cy=cy, r=r):
                if 0 <= x < width and 0 <= y < height:
                    yield x, y

    def _ring_coords(self, *, cx: int, cy: int, r: int) -> Iterable[Tuple[int, int]]:
        if r == 0:
            yield cx, cy
            return

        x_min = cx - r
        x_max = cx + r
        y_min = cy - r
        y_max = cy + r

        for x in range(x_min, x_max + 1):
            yield x, y_min
        for y in range(y_min + 1, y_max + 1):
            yield x_max, y
        for x in range(x_max - 1, x_min - 1, -1):
            yield x, y_max
        for y in range(y_max - 1, y_min, -1):
            yield x_min, y

    def _match_color(self, rgb: Union[Rgb, Tuple[int, int, int, int]], target: Rgb, similarity: float) -> bool:
        r1, g1, b1 = int(rgb[0]), int(rgb[1]), int(rgb[2])
        r2, g2, b2 = target
        dist = math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
        max_dist = math.sqrt(3 * (255 ** 2))
        sim = 1.0 - (dist / max_dist)
        return sim >= similarity

    def _parse_hex_color(self, value: object) -> Rgb:
        if value is None:
            raise ValueError(i18n_t("errors.color_is_required"))

        s = str(value).strip()
        if s.startswith("#"):
            s = s[1:]
        if len(s) != 6:
            raise ValueError(i18n_t("errors.invalid_color", detail=value))

        r = int(s[0:2], 16)
        g = int(s[2:4], 16)
        b = int(s[4:6], 16)
        return r, g, b

    def _parse_multi_colors(self, value: object) -> List[Tuple[int, int, Rgb]]:
        if value is None:
            return []
        s = str(value).strip()
        if not s:
            return []

        rules: List[Tuple[int, int, Rgb]] = []
        for item in s.split(","):
            chunk = item.strip()
            if not chunk:
                continue
            parts = [p.strip() for p in chunk.split("|")]
            if len(parts) != 3:
                continue
            try:
                dx = int(float(parts[0]))
                dy = int(float(parts[1]))
                c = self._parse_hex_color(parts[2])
                rules.append((dx, dy, c))
            except Exception:
                continue

        return rules

    def _normalize_direction(self, value: object) -> int:
        if value is None:
            return 0

        if isinstance(value, str):
            s = value.strip()
            mapping: Dict[str, int] = {
                "leftTopToRightBottom": 0,
                "rightTopToLeftBottom": 1,
                "leftBottomToRightTop": 2,
                "rightBottomToLeftTop": 3,
                "centerToOut": 4,
                "outToCenter": 5,
            }
            if s in mapping:
                return mapping[s]
            if s.isdigit():
                try:
                    return int(s)
                except Exception:
                    return 0

        try:
            return int(value)
        except Exception:
            return 0

    def _normalize_region(self, value: object) -> Tuple[int, int, int, int]:
        screen_w, screen_h = pyautogui.size() if pyautogui else (0, 0)
        if value is None:
            return 0, 0, int(screen_w), int(screen_h)

        if isinstance(value, dict):
            x = int(value.get("x") or 0)
            y = int(value.get("y") or 0)
            w = value.get("w")
            h = value.get("h")
            w = int(w) if w is not None else int(screen_w)
            h = int(h) if h is not None else int(screen_h)
            return x, y, w, h

        x = int(getattr(value, "x", 0) or 0)
        y = int(getattr(value, "y", 0) or 0)
        w = getattr(value, "w", None)
        h = getattr(value, "h", None)
        w = int(w) if w is not None else int(screen_w)
        h = int(h) if h is not None else int(screen_h)
        return x, y, w, h


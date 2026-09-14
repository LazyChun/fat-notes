/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:21:31
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:21:31
 */
const getDefaultRelateAnchors = (
  oPos: Block.Position,
  tPos: Block.Position,
) => {
  const oRight = oPos.x + oPos.w;
  const oBottom = oPos.y + oPos.h;
  const tRight = tPos.x + tPos.w;
  const tBottom = tPos.y + tPos.h;

  // 1. tPos完全在oPos右边
  if (tPos.x >= oRight) {
    // 进一步检查垂直位置
    if (tPos.y >= oBottom) {
      // 右下方完全错开
      return ["right", "top"];
    } else if (tBottom <= oPos.y) {
      // 右上方完全错开
      return ["right", "bottom"];
    } else {
      // 完全在右边
      return ["right", "left"];
    }
  }

  // 2. tPos完全在oPos左边
  if (tRight <= oPos.x) {
    if (tPos.y >= oBottom) {
      // 左下方完全错开
      return ["left", "top"];
    } else if (tBottom <= oPos.y) {
      // 左上方完全错开
      return ["left", "bottom"];
    } else {
      // 完全在左边
      return ["left", "right"];
    }
  }

  // 3. tPos完全在oPos上边
  if (tBottom <= oPos.y) {
    if (tPos.x >= oRight) {
      // 右上方完全错开 (已在上方处理，但为完整性)
      return ["top", "left"];
    } else if (tRight <= oPos.x) {
      // 左上方完全错开
      return ["top", "right"];
    } else {
      // 完全在上边
      return ["top", "bottom"];
    }
  }

  // 4. tPos完全在oPos下边
  if (tPos.y >= oBottom) {
    if (tPos.x >= oRight) {
      // 右下方完全错开
      return ["bottom", "left"];
    } else if (tRight <= oPos.x) {
      // 左下方完全错开
      return ["bottom", "right"];
    } else {
      // 完全在下边
      return ["bottom", "top"];
    }
  }

  // 默认情况或其他重叠情况
  return ["right", "left"];
};

export default { getDefaultRelateAnchors };

/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:28:37
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:28:37
 */
import { value } from "utils";

// 获取padding值
const getPaddingValues = (
  padding: Block.FramePadding,
  // top right bottom left
  ...defaultValue: number[]
) => {
  const [dTop, dRight, dBottom, dLeft] = value.getCssValues(...defaultValue);
  return {
    left: value.getUnNilValue(padding?.left, padding?.all, dLeft),
    top: value.getUnNilValue(padding?.top, padding?.all, dTop),
    right: value.getUnNilValue(padding?.right, padding?.all, dRight),
    bottom: value.getUnNilValue(padding?.bottom, padding?.all, dBottom),
  };
};

// 获取边配置
const getBorderValues = (
  borders: Block.FrameBorder[],
  defaultBorder?: Block.FrameBorder,
) => {
  let all: Block.FrameBorder = undefined;
  let left: Block.FrameBorder = undefined;
  let right: Block.FrameBorder = undefined;
  let top: Block.FrameBorder = undefined;
  let bottom: Block.FrameBorder = undefined;
  borders.forEach((b) => {
    switch (b.position) {
      case "all":
        all = b;
        break;
      case "left":
        left = b;
        break;
      case "right":
        right = b;
        break;
      case "top":
        top = b;
        break;
      case "bottom":
        bottom = b;
        break;
    }
  });
  return {
    left: {
      color: left?.color || all?.color || defaultBorder?.color,
      with: value.getUnNilValue(left?.width, all?.width, defaultBorder?.width),
    },
    right: {
      color: right?.color || all?.color || defaultBorder?.color,
      with: value.getUnNilValue(right?.width, all?.width, defaultBorder?.width),
    },
    top: {
      color: top?.color || all?.color || defaultBorder?.color,
      with: value.getUnNilValue(top?.width, all?.width, defaultBorder?.width),
    },
    bottom: {
      color: bottom?.color || all?.color || defaultBorder?.color,
      with: value.getUnNilValue(
        bottom?.width,
        all?.width,
        defaultBorder?.width,
      ),
    },
  };
};

// 获取角配置
const getRadiuValues = (
  radius: Block.FrameBorderRadius, // topLeft topright bottomLeft bottomRight
  ...defaultValue: number[]
) => {
  const [tl, tr, bl, br] = value.getCssValues(...defaultValue);
  return {
    topLeft: value.getUnNilValue(radius?.topLeft, radius?.all, tl),
    topRight: value.getUnNilValue(radius?.topRight, radius?.all, tr),
    bottomLeft: value.getUnNilValue(radius?.bottomLeft, radius?.all, bl),
    bottomRight: value.getUnNilValue(radius?.bottomRight, radius?.all, br),
  };
};

export default { getPaddingValues, getBorderValues, getRadiuValues };

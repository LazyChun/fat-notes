/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:41:21
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:41:21
 */
import { CSSProperties, useMemo } from "react";
import { fatStyle } from "utils";

interface UseBoxFrameStyleProps {
  // 默认border值
  defaultBorder?: Block.FrameBorder;
  // 默认padding值
  defaultPadding?: [number, number, number, number];
  boxStyleConf: {
    boxShadow?: string;
    showShadow?: boolean;
    // 圆角
    radius: Block.FrameBorderRadius;
    // 边宽
    border: Block.FrameBorder[];
    // 内边距
    padding: Block.FramePadding;
  };
}

const useBoxFrameStyle = (props: UseBoxFrameStyleProps) => {
  const { boxStyleConf, defaultBorder, defaultPadding = [8, 4, 8, 4] } = props;
  const [bShadow, borderColorWidth, borderRadius, paddingStyle] =
    useMemo(() => {
      // 边框阴影
      const boxShadow =
        boxStyleConf?.boxShadow ||
        "0 6px 16px -8px rgba(0, 0, 0, 0.08), 0 9px 28px 0 rgba(0, 0, 0, 0.05), 0 12px 48px 16px rgba(0, 0, 0, 0.03)";
      let bShadow = `${boxShadow}`;
      if (!boxStyleConf?.showShadow) {
        bShadow = "none";
      }

      // 边配置
      let borderColorWidth: CSSProperties = {};
      if (boxStyleConf?.border) {
        const border = fatStyle.getBorderValues(boxStyleConf?.border, {
          width: 1,
          color: "#d3d8df",
          position: "all",
          id: "default",
          ...defaultBorder,
        });
        const bLeft = `${border.left.with}px solid ${border.left.color}`;
        const bTop = `${border.top.with}px solid ${border.top.color}`;
        const bRight = `${border.right.with}px solid ${border.right.color}`;
        const bBottom = `${border.bottom.with}px solid ${border.bottom.color}`;
        borderColorWidth.borderLeft = bLeft;
        borderColorWidth.borderTop = bTop;
        borderColorWidth.borderRight = bRight;
        borderColorWidth.borderBottom = bBottom;
      }
      // 圆角配置
      let boarderRadius: CSSProperties = {};
      if (boxStyleConf.radius) {
        const radius = fatStyle.getRadiuValues(boxStyleConf?.radius, 10);
        const bTopLeftRadius = radius.topLeft + "px";
        const bTopRightRadius = radius.topRight + "px";
        const bBottomLeftRadius = radius.bottomLeft + "px";
        const bBottomRightRadius = radius.bottomRight + "px";
        boarderRadius = {
          borderTopLeftRadius: bTopLeftRadius,
          borderTopRightRadius: bTopRightRadius,
          borderBottomLeftRadius: bBottomLeftRadius,
          borderBottomRightRadius: bBottomRightRadius,
        };
      }
      // padding配置
      let paddingStyle: CSSProperties = {};
      if (boxStyleConf.padding) {
        const padding = fatStyle.getPaddingValues(
          boxStyleConf.padding,
          ...defaultPadding,
        );
        paddingStyle = {
          paddingLeft: padding.left,
          paddingRight: padding.right,
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
        };
      }

      return [bShadow, borderColorWidth, boarderRadius, paddingStyle];
    }, [boxStyleConf, defaultBorder, defaultPadding]);

  return { bShadow, borderColorWidth, borderRadius, paddingStyle };
};

export default useBoxFrameStyle;

import React, { CSSProperties, useMemo } from "react";
import styles from "./FlowToolbar.less";
import classNames from "classnames";
import { AddButton, RunButton, FixLayout, ZoomHandle } from "./components";
import { Space } from "antd";
import { fatStyle, color } from "utils";
import { When } from "react-if";

interface FlowToolbarProps {
  className?: string;
  flowToolbar?: Block.FlowToolbar;
  // 缩放类型 auto-自适应  custom-自定义缩放值
  zoomType: "atuo" | "custom" | string;
  // 缩放值
  zoom: number;
  // 更新zoom
  onUpdateZoom?: (zoom: number) => void;
  // 更新zoomType
  onUpdateZoomType?: (zoomType: string) => void;
  onAutoFit: () => void;
  // 添加节点
  onAddNode?: (clickPos: UI.Position) => void;
  onRun?: () => void;
  isRunning?: boolean;
}

const FlowToolbar = (props: FlowToolbarProps) => {
  const {
    flowToolbar,
    zoom,
    zoomType,
    onUpdateZoom,
    onUpdateZoomType,
    onAutoFit,
    onAddNode,
    onRun,
    isRunning,
  } = props;
  const isHorizontal = ["bottom", "top"].includes(flowToolbar?.position);

  const [bShadow, borderColorWidth, borderRadius, paddingStyle] =
    useMemo(() => {
      // 边框阴影
      const boxShadow =
        flowToolbar?.boxShadow ||
        "0 6px 16px -8px rgba(0, 0, 0, 0.08), 0 9px 28px 0 rgba(0, 0, 0, 0.05), 0 12px 48px 16px rgba(0, 0, 0, 0.03)";
      let bShadow = `${boxShadow}`;
      if (!flowToolbar?.showShadow) {
        bShadow = "none";
      }

      // 边配置
      let borderColorWidth: CSSProperties = {};
      if (flowToolbar?.border) {
        const border = fatStyle.getBorderValues(flowToolbar?.border, {
          width: 1,
          color: "#d3d8df",
          position: "all",
          id: "default",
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
      if (flowToolbar.radius) {
        const radius = fatStyle.getRadiuValues(flowToolbar?.radius, 10);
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
      if (flowToolbar.padding) {
        const padding = fatStyle.getPaddingValues(
          flowToolbar.padding,
          8,
          4,
          8,
          4
        );
        paddingStyle = {
          paddingLeft: padding.left,
          paddingRight: padding.right,
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
        };
      }

      return [bShadow, borderColorWidth, boarderRadius, paddingStyle];
    }, [flowToolbar]);

  const bgColor = flowToolbar?.bgColor || "white";
  const isDark = color.isDarkColor(bgColor);
  return (
    <div
      style={{
        backgroundColor: bgColor,
        boxShadow: bShadow,
        ...borderColorWidth,
        ...borderRadius,
        ...paddingStyle,
      }}
      className={classNames(
        styles.container,
        props.className,
        classNames({
          [styles.bottom]: flowToolbar?.position === "bottom",
          [styles.top]: flowToolbar?.position === "top",
          [styles.left]: flowToolbar?.position === "left",
          [styles.right]: flowToolbar?.position === "right",
        })
      )}
    >
      <Space orientation={isHorizontal ? "horizontal" : "vertical"}>
        <ZoomHandle
          zoom={zoom}
          isBgDark={isDark}
          zoomType={zoomType}
          onUpdateZoom={onUpdateZoom}
          onUpdateZoomType={onUpdateZoomType}
          isVertical={!isHorizontal}
          onAutoFit={onAutoFit}
        />
        <FixLayout isBgDark={isDark} />
        <AddButton
          onAddNode={onAddNode}
          isVertical={!isHorizontal}
          isBgDark={isDark}
        />
      </Space>
      <RunButton isVertical={!isHorizontal} onRun={onRun} loading={isRunning} />
    </div>
  );
};

export default FlowToolbar;

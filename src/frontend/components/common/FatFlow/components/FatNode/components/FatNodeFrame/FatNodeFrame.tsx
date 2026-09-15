import React, { ReactNode, useCallback, useRef } from "react";
import styles from "./FatNodeFrame.less";
import { FatNodeDot } from "../";
import { useBoxFrameStyle } from "hooks";
import { basic } from "utils";
import classNames from "classnames";
import { When } from "react-if";

interface FatNodeFrameProps<T> {
  flowStyleConf: Block.FlowStyle;
  nodeInfo: Draw.FlowNode;
  children: ReactNode;
  clazzName: string;
  onAddNode?: (
    clickPos: UI.Position,
    flowPos: UI.Position,
    triggerNode?: Draw.FlowNode,
    triggerNodeInfo?: T,
    // 父节点点击添加的点
    triggerDot?: Draw.FlowDot,
  ) => void;
  getGraphPos: (x: number, y: number) => UI.Position;
  onResize?: (w: number, h: number) => void;
  isRunning?: boolean;
  onDotPosUpdate?: (nodeId: string, dotId: string) => void;
}

const FatNodeFrame = <T,>(props: FatNodeFrameProps<T>) => {
  const {
    flowStyleConf,
    nodeInfo,
    onAddNode,
    getGraphPos,
    children,
    clazzName,
    onResize,
    isRunning,
    onDotPosUpdate,
  } = props;
  const { dots = [] } = nodeInfo || {};
  const { line, card } = flowStyleConf;
  const { bShadow, borderColorWidth, borderRadius, paddingStyle } =
    useBoxFrameStyle({
      boxStyleConf: card,
      defaultPadding: [0, 0, 0, 0],
      defaultBorder: {
        id: basic.uuid(),
        position: "all",
        width: 1,
        color: nodeInfo?.color || "#1890ff",
      },
    });

  const resizeRef = useRef<{
    isResizing: boolean;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  }>({
    isResizing: false,
    startX: 0,
    startY: 0,
    startW: 0,
    startH: 0,
  });

  const handleResizeStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    resizeRef.current = {
      isResizing: true,
      startX: e.clientX,
      startY: e.clientY,
      startW: nodeInfo.w,
      startH: nodeInfo.h,
    };
    document.addEventListener("mousemove", handleResizeMove);
    document.addEventListener("mouseup", handleResizeEnd);
  };

  const handleResizeMove = useCallback(
    (e: MouseEvent) => {
      if (!resizeRef.current.isResizing) return;
      const dx = e.clientX - resizeRef.current.startX;
      const dy = e.clientY - resizeRef.current.startY;

      const newW = Math.max(200, resizeRef.current.startW + dx);
      const newH = Math.max(80, resizeRef.current.startH + dy);

      onResize?.(newW, newH);
    },
    [onResize],
  );

  const handleResizeEnd = useCallback(() => {
    resizeRef.current.isResizing = false;
    document.removeEventListener("mousemove", handleResizeMove);
    document.removeEventListener("mouseup", handleResizeEnd);
  }, [handleResizeMove]);

  const STATIC_NODE_TYPES = [
    "annotation",
    "richText",
    "backdrop",
    "drawingBoard",
  ];
  const isStaticNode = STATIC_NODE_TYPES.includes(nodeInfo.type.valueOf());
  const showResize =
    (["iteration", "loop"].includes(nodeInfo.type.valueOf()) || isStaticNode) &&
    !isRunning;

  return (
    <div
      id={nodeInfo.id}
      className={classNames(styles.fatNode, clazzName, {
        [styles.canResize]: showResize,
      })}
      style={{
        // 注释/背景板节点需要自身控制背景(含透明度)，框架背景透明避免混色
        backgroundColor: ["annotation", "backdrop"].includes(
          nodeInfo.type.valueOf(),
        )
          ? "transparent"
          : card.bgColor || "white",
        boxShadow: bShadow,
        ...borderColorWidth,
        ...borderRadius,
        ...paddingStyle,
      }}
    >
      {children}
      {dots.map((dot) => {
        return (
          <FatNodeDot
            key={dot.id}
            dot={dot}
            nodeInfo={nodeInfo}
            onAddNode={onAddNode}
            getGraphPos={getGraphPos}
            isRunning={isRunning}
            onDotPosUpdate={onDotPosUpdate}
          />
        );
      })}
      <When condition={showResize}>
        <div className={styles.resizeHandle} onMouseDown={handleResizeStart} />
      </When>
    </div>
  );
};

export default FatNodeFrame;

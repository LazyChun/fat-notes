import React, { useLayoutEffect, useRef, useState } from "react";
import styles from "./FatNodeDot.less";
import classNames from "classnames";
import { When } from "react-if";
import { PlusOutlined } from "@ant-design/icons";

interface FatNodeDotProps<T> {
  dot: Draw.FlowDot;
  nodeInfo: any;
  onAddNode?: (
    clickPos: UI.Position,
    flowPos: UI.Position,
    triggerNode?: Draw.FlowNode,
    triggerNodeInfo?: T,
    // 父节点点击添加的点
    triggerDot?: Draw.FlowDot,
  ) => void;
  getGraphPos: (x: number, y: number) => UI.Position;
  isRunning?: boolean;
  onDotPosUpdate?: (nodeId: string, dotId: string) => void;
}

const FatNodeDot = <T,>(props: FatNodeDotProps<T>) => {
  const { dot, onAddNode, getGraphPos, nodeInfo, isRunning, onDotPosUpdate } =
    props;
  const pos = dot.position || "bottom";
  const [anchorTop, setAnchorTop] = useState<number>();
  const lastTopRef = useRef<number>();

  const cssVars = {
    "--dot-size": `${dot.size}px`,
    "--dot-color": dot.color,
    "--dot-radius": dot.shape === "square" ? "0%" : "50%",
    "--dot-hover-size": `${dot.hoverSize || dot.size}px`,
    "--dot-hover-color": dot.hoverColor || dot.color,
    "--dot-hover-radius":
      (dot.hoverShape || dot.shape) === "square" ? "0%" : "50%",
    pointerEvents: isRunning ? "none" : "auto",
  } as React.CSSProperties;

  useLayoutEffect(() => {
    if (!dot?.refId || !nodeInfo?.id) {
      setAnchorTop(undefined);
      lastTopRef.current = undefined;
      return;
    }

    const nodeEl = document.getElementById(nodeInfo.id);
    if (!nodeEl) return;

    let rafId = 0;

    const findRegion = () => {
      const selector = dot.refType
        ? `[data-dot-ref-id="${dot.refId}"][data-dot-ref-type="${dot.refType}"]`
        : `[data-dot-ref-id="${dot.refId}"]`;
      return nodeEl.querySelector(selector) as HTMLElement | null;
    };

    const compute = () => {
      const regionEl = findRegion();
      if (!regionEl) return;

      let nextTop: number | undefined;
      if (regionEl.offsetParent === nodeEl) {
        nextTop = regionEl.offsetTop + regionEl.offsetHeight / 2;
      } else {
        const nodeRect = nodeEl.getBoundingClientRect();
        const regionRect = regionEl.getBoundingClientRect();
        const baseH = Number(nodeInfo?.h || 0);
        const scale = baseH > 0 ? nodeRect.height / baseH : 1;
        nextTop =
          (regionRect.top - nodeRect.top + regionRect.height / 2) /
          (scale || 1);
      }

      if (typeof nextTop === "number" && lastTopRef.current !== nextTop) {
        lastTopRef.current = nextTop;
        setAnchorTop(nextTop);
      }
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(compute);
    };

    schedule();

    const ro = new ResizeObserver(schedule);
    ro.observe(nodeEl);

    const mo = new MutationObserver(schedule);
    mo.observe(nodeEl, {
      subtree: true,
      childList: true,
      attributes: true,
    });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
    };
  }, [dot?.refId, dot?.refType, nodeInfo?.id]);

  useLayoutEffect(() => {
    if (typeof anchorTop === "number") {
      onDotPosUpdate?.(nodeInfo?.id, dot.id);
    }
  }, [anchorTop, nodeInfo?.id, dot.id, onDotPosUpdate]);

  const dotStyle: React.CSSProperties = { ...cssVars };
  if (
    typeof anchorTop === "number" &&
    (pos === "right" || pos === "left") &&
    dot?.refId
  ) {
    dotStyle.top = anchorTop;
  }

  return (
    <div
      className={classNames(styles.fatNodeDot, styles[pos])}
      style={dotStyle}
      data-dot-id={dot.id}
      data-dot-type={dot.dotType}
      data-node-id={nodeInfo?.id}
      data-dot-ref-id={dot.refId}
      data-dot-ref-type={dot.refType}
      onClick={(e) => {
        e.stopPropagation();
        if (isRunning) return;
        if (!dot.addable) {
          return;
        }
        let flowPos: UI.Position = { x: 0, y: 0 };
        if (getGraphPos) {
          const p = getGraphPos(e.clientX, e.clientY);
          flowPos = { x: p.x, y: p.y };
        }
        onAddNode &&
          onAddNode(
            { x: e.clientX, y: e.clientY },
            flowPos,
            nodeInfo,
            nodeInfo,
            dot,
          );
      }}
    >
      <div className={styles.dotPoint}>
        <When condition={dot.addable && !isRunning}>
          <div className={styles.plus}>
            <PlusOutlined />
          </div>
        </When>
      </div>
    </div>
  );
};

export default FatNodeDot;

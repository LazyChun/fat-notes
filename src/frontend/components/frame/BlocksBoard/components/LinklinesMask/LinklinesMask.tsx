import React, { Fragment, useEffect, useMemo, useRef } from "react";
import { flatMap, isEmpty, isEqual } from "lodash";
import styles from "./LinklinesMask.less";
import { useSafeState } from "ahooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { BlockType } from "enums";
import { block } from "utils";
import { onUpdateConnections } from "reducers/board/boardSlice";

interface Connection extends Block.LinkLine {
  from: string;
  to: string;
}

interface LinePath {
  path: string;
  connectionId: string;
}

const SCALE_EPSILON = 0.01;

const roundPx = (value: number) => Math.round(value * 10) / 10;

// getBoundingClientRect 是视觉像素，SVG 路径用的是局部坐标。祖先有缩放时两者会差一个比例。
const resolveSvgScale = (svg: SVGSVGElement | null) => {
  if (!svg || svg.clientWidth <= 0 || svg.clientHeight <= 0) {
    return { x: 1, y: 1 };
  }
  const rect = svg.getBoundingClientRect();
  const rawX = rect.width / svg.clientWidth;
  const rawY = rect.height / svg.clientHeight;
  return {
    x: Number.isFinite(rawX) && Math.abs(rawX - 1) > SCALE_EPSILON ? rawX : 1,
    y: Number.isFinite(rawY) && Math.abs(rawY - 1) > SCALE_EPSILON ? rawY : 1,
  };
};

const sameLinePaths = (prev: LinePath[], next: LinePath[]) => {
  if (prev.length !== next.length) {
    return false;
  }
  return prev.every(
    (item, index) =>
      item.connectionId === next[index].connectionId &&
      item.path === next[index].path,
  );
};

const calcConnectPath = (
  connection: Connection,
  wrapDom: HTMLElement,
  origin: DOMRect,
  scaleX: number,
  scaleY: number,
) => {
  const fromDotRect = wrapDom
    .querySelector(
      "#" + "dot_" + connection.fromId + "_slot_" + connection.fromAnchor,
    )
    ?.getBoundingClientRect();
  const toDotRect = wrapDom
    .querySelector(
      "#" + "dot_" + connection.toId + "_slot_" + connection.toAnchor,
    )
    ?.getBoundingClientRect();
  if (
    !fromDotRect ||
    !toDotRect ||
    fromDotRect.width === 0 ||
    fromDotRect.height === 0 ||
    toDotRect.width === 0 ||
    toDotRect.height === 0
  ) {
    return "";
  }

  const toLocalX = (value: number) => (value - origin.left) / scaleX;
  const toLocalY = (value: number) => (value - origin.top) / scaleY;
  const fromW = fromDotRect.width / scaleX;
  const fromH = fromDotRect.height / scaleY;
  const toW = toDotRect.width / scaleX;
  const toH = toDotRect.height / scaleY;

  let startX = toLocalX(fromDotRect.left);
  let startY = toLocalY(fromDotRect.top) + fromH / 2;
  if (connection.fromAnchor === "right") {
    startX = toLocalX(fromDotRect.left) + fromW;
  } else if (connection.fromAnchor === "bottom") {
    startX = toLocalX(fromDotRect.left) + fromW / 2;
    startY = toLocalY(fromDotRect.top) + fromH;
  } else if (connection.fromAnchor === "top") {
    startX = toLocalX(fromDotRect.left) + fromW / 2;
    startY = toLocalY(fromDotRect.top);
  }

  let endX = toLocalX(toDotRect.left);
  let endY = toLocalY(toDotRect.top) + toH / 2;
  if (connection.toAnchor === "right") {
    endX = toLocalX(toDotRect.left) + toW;
  } else if (connection.toAnchor === "bottom") {
    endX = toLocalX(toDotRect.left) + toW / 2;
    endY = toLocalY(toDotRect.top) + toH;
  } else if (connection.toAnchor === "top") {
    endX = toLocalX(toDotRect.left) + toW / 2;
    endY = toLocalY(toDotRect.top);
  }

  const startControlPointOffset = 60;
  const controlPointOffset = 150;
  let path = "";

  if (connection.fromAnchor === "right") {
    path = `M ${roundPx(startX)} ${roundPx(startY)} C ${roundPx(
      startX + startControlPointOffset,
    )} ${roundPx(startY)},`;
  } else if (connection.fromAnchor === "left") {
    path = `M ${roundPx(startX)} ${roundPx(startY)} C ${roundPx(
      startX - startControlPointOffset,
    )} ${roundPx(startY)},`;
  } else if (connection.fromAnchor === "bottom") {
    path = `M ${roundPx(startX)} ${roundPx(startY)} C ${roundPx(startX)} ${roundPx(
      startY + startControlPointOffset,
    )},`;
  } else if (connection.fromAnchor === "top") {
    path = `M ${roundPx(startX)} ${roundPx(startY)} C ${roundPx(startX)} ${roundPx(
      startY - startControlPointOffset,
    )},`;
  }
  if (connection.toAnchor === "left") {
    path += `${roundPx(endX - controlPointOffset)} ${roundPx(endY)}, ${roundPx(endX)} ${roundPx(endY)}`;
  } else if (connection.toAnchor === "top") {
    path += `${roundPx(endX)} ${roundPx(endY - controlPointOffset)}, ${roundPx(endX)} ${roundPx(endY)}`;
  } else if (connection.toAnchor === "right") {
    path += `${roundPx(endX + controlPointOffset)} ${roundPx(endY)}, ${roundPx(endX)} ${roundPx(endY)}`;
  } else if (connection.toAnchor === "bottom") {
    path += `${roundPx(endX)} ${roundPx(endY + controlPointOffset)}, ${roundPx(endX)} ${roundPx(endY)}`;
  }
  return path;
};

interface _LinklinesMaskProps {
  blocks: Block.Item[];
  containerWidth: number;
  wrapId: string;
  boardId: string;
  dragging: boolean;
}

const _LinklinesMask = (props: _LinklinesMaskProps) => {
  const { blocks, wrapId, boardId, dragging } = props;
  const dispatch = useAppDispatch();
  const oConnections = useAppSelector((state) => {
    return state.board.connectionsMap?.[boardId] || [];
  }, isEqual);
  //  连接线
  const [linePaths, setLinePaths] = useSafeState<LinePath[]>([]);
  const linePathsRef = useRef<LinePath[]>([]);
  linePathsRef.current = linePaths;
  const svgRef = useRef<SVGSVGElement>(null);
  const connections = useMemo(() => {
    // 隐藏的group 或者 多标签的tabs 或者多页的scene
    const hiddenLayouts = blocks.filter(
      (w) =>
        (w.type === BlockType.group && !w.options?.group?.expand) ||
        (w.type === BlockType.tabs &&
          (w.options?.tabs?.boxs?.length || 1) > 1) ||
        (w.type === BlockType.scene &&
          (w.options?.scene?.boxs?.length || 1) > 1) ||
        (w.type === BlockType.carousel &&
          (w.options?.carousel?.slides?.length || 1) > 1)
    );
    const hiddenLayoutsCIds = block.getAllChildrenBlockIds(
      blocks,
      hiddenLayouts.map((l) => l.id),
      true
    );

    const allLinklines = flatMap(blocks.map((item) => item.linkLines || []));
    if (isEmpty(hiddenLayoutsCIds)) {
      return allLinklines.map((item) => {
        return { from: item.fromId, to: item.toId, ...item } as Connection;
      });
    }
    return allLinklines
      .filter((item) => {
        const fromHidden = hiddenLayoutsCIds.includes(item.fromId);
        const toHidden = hiddenLayoutsCIds.includes(item.toId);
        if (fromHidden && toHidden) {
          return false;
        }
        return true;
      })
      .map((item) => {
        const fromHidden = hiddenLayoutsCIds.includes(item.fromId);
        const toHidden = hiddenLayoutsCIds.includes(item.toId);

        if (fromHidden || toHidden) {
          let fromId = item.fromId;
          let toId = item.toId;
          let fromAnchor = item.fromAnchor;
          let toAnchor = item.toAnchor;
          let fBlock = blocks.find((w) => w.id === item.fromId);
          let tBlock = blocks.find((w) => w.id === item.toId);
          if (fromHidden) {
            const pBlock = block.getDisplayParentBlockWhenChildrenAreHidden(
              blocks,
              item.fromId
            );
            if (pBlock) {
              fBlock = pBlock;
            }
          }
          if (toHidden) {
            const pBlock = block.getDisplayParentBlockWhenChildrenAreHidden(
              blocks,
              item.toId
            );
            if (pBlock) {
              tBlock = pBlock;
            }
          }
          const fY = fBlock?.layout?.y || 1;
          const tY = tBlock?.layout?.y || 1;
          if (fromHidden) {
            fromId = fBlock?.id;
            if (fY < tY) {
              fromAnchor = "bottom";
            } else {
              fromAnchor = "top";
            }
          }
          if (toHidden) {
            toId = tBlock?.id;
            if (fY < tY) {
              toAnchor = "top";
            } else {
              toAnchor = "bottom";
            }
          }

          return {
            ...item,
            fromId,
            toId,
            from: fromId,
            to: toId,
            fromAnchor,
            toAnchor,
          } as Connection;
        }
        return { from: item.fromId, to: item.toId, ...item } as Connection;
      });
  }, [blocks.map((item) => $.toKey(item.layout, item.linkLines))]);

  useEffect(() => {
    if ($.toKey(connections) !== $.toKey(oConnections)) {
      dispatch(onUpdateConnections({ boardId, connections }));
    }
  }, [$.toKey(connections)]);

  const refreshLinkLines = useAppSelector((state) => {
    const toKey = state.board.refreshLinkLines;
    if (toKey?.startsWith(boardId)) {
      return toKey;
    }
    return "";
  }, isEqual);
  // 栅格用百分比定位，窗口缩放时卡片会跟着走，但连线是绝对像素，必须按锚点重算
  useEffect(() => {
    let cancelled = false;
    let raf = 0;

    const measure = () => {
      if (cancelled) {
        return;
      }
      const wrapEle = document.getElementById(wrapId);
      if (!wrapEle || !connections.length) {
        if (linePathsRef.current.length) {
          linePathsRef.current = [];
          setLinePaths([]);
        }
        return;
      }
      const origin = wrapEle.getBoundingClientRect();
      const scale = resolveSvgScale(svgRef.current);
      const paths: LinePath[] = connections.map((item) => {
        return {
          connectionId: item.id,
          path: calcConnectPath(item, wrapEle, origin, scale.x, scale.y),
        };
      });
      if (!sameLinePaths(linePathsRef.current, paths)) {
        linePathsRef.current = paths;
        setLinePaths(paths);
      }
    };

    // GridStack 在父级 effect 里写定位，下一帧再量才读得到锚点
    raf = requestAnimationFrame(() => {
      raf = 0;
      measure();
    });
    const slowTimer = window.setTimeout(measure, 200);

    const wrapEle = document.getElementById(wrapId);
    let resizeObserver: ResizeObserver | undefined;
    if (wrapEle && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        measure();
      });
      resizeObserver.observe(wrapEle);
    }

    return () => {
      cancelled = true;
      if (raf) {
        cancelAnimationFrame(raf);
      }
      window.clearTimeout(slowTimer);
      resizeObserver?.disconnect();
    };
  }, [
    $.toKey(
      connections,
      blocks.map((item) => item.layout),
      refreshLinkLines,
    ),
    wrapId,
  ]);
  return (
    <svg
      ref={svgRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 1,
      }}
    >
      <defs>
        <marker
          id="arrowhead"
          markerWidth="6"
          markerHeight="4"
          refX="6"
          refY="2"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,4 L6,2 Z" fill="#1890ff" />
        </marker>
      </defs>
      {!isEmpty(linePaths) &&
        connections.map((connection) => {
          const fromBlock = blocks.find((w) => w.id === connection.from);
          const toBlock = blocks.find((w) => w.id === connection.to);
          const linePath = linePaths.find(
            (item) => item.connectionId === connection.id
          );
          const pathId = `path-${connection.from}-${connection.to}`;
          if (!fromBlock || !toBlock || !linePath?.path) return null;

          return (
            <Fragment key={`${connection.from}-${connection.to}`}>
              <path
                id={pathId}
                key={`${connection.from}-${connection.to}`}
                style={{ pointerEvents: "stroke" }}
                d={linePath.path}
                className={styles.connectionPath}
                stroke="#1890ff"
                strokeWidth="2"
                fill="none"
                markerEnd="url(#arrowhead)"
              />
              <circle className={styles.flowBall}>
                <animateMotion dur="3s" repeatCount="indefinite" rotate="auto">
                  <mpath xlinkHref={`#${pathId}`} />
                </animateMotion>
              </circle>
            </Fragment>
          );
        })}
    </svg>
  );
};

interface LinklinesMaskProps extends _LinklinesMaskProps {
  inEdit: boolean;
}

// 链接线渲染
const LinklinesMask = (props: LinklinesMaskProps) => {
  const { inEdit, containerWidth, dragging } = props;
  const showEventLinkLines = useAppSelector(
    (state) => state.settings.showEventLinkLines !== false,
  );
  return inEdit && containerWidth && !dragging && showEventLinkLines ? (
    <_LinklinesMask {...props} />
  ) : null;
};

export default LinklinesMask;

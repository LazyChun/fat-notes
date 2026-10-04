import React, { Fragment, useEffect, useMemo } from "react";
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
  const connections = useMemo(() => {
    // 隐藏的group 或者 多标签的tabs 或者多页的scene
    const hiddenLayouts = blocks.filter(
      (w) =>
        (w.type === BlockType.group && !w.options?.group?.expand) ||
        (w.type === BlockType.tabs &&
          (w.options?.tabs?.boxs?.length || 1) > 1) ||
        (w.type === BlockType.scene &&
          (w.options?.scene?.boxs?.length || 1) > 1)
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
  const calcConnectPath = (
    connection: Connection,
    wrapDom: HTMLElement,
    wrapRect: DOMRect
  ) => {
    const fromDotRect = wrapDom
      .querySelector(
        "#" + "dot_" + connection.fromId + "_slot_" + connection.fromAnchor
      )
      ?.getBoundingClientRect();
    const toDotRect = wrapDom
      .querySelector(
        "#" + "dot_" + connection.toId + "_slot_" + connection.toAnchor
      )
      ?.getBoundingClientRect();
    if (!fromDotRect || !toDotRect || !wrapRect) {
      return "";
    }
    const dotSize = 8;
    let startX = fromDotRect.left - wrapRect.left;
    let startY = fromDotRect.top - wrapRect.top + dotSize / 2;
    if (connection.fromAnchor === "right") {
      startX = fromDotRect.left - wrapRect.left + dotSize;
    } else if (connection.fromAnchor === "bottom") {
      startX = fromDotRect.left - wrapRect.left + dotSize / 2;
      startY = fromDotRect.top - wrapRect.top + dotSize;
    } else if (connection.fromAnchor === "top") {
      startX = fromDotRect.left - wrapRect.left + dotSize / 2;
      startY = fromDotRect.top - wrapRect.top;
    }

    let endX = toDotRect.left - wrapRect.left;
    let endY = toDotRect.top - wrapRect.top + dotSize / 2;

    if (connection.toAnchor === "right") {
      endX = toDotRect.left - wrapRect.left + dotSize;
    } else if (connection.toAnchor === "bottom") {
      endX = toDotRect.left - wrapRect.left + dotSize / 2;
      endY = toDotRect.top - wrapRect.top + dotSize;
    } else if (connection.toAnchor === "top") {
      endX = toDotRect.left - wrapRect.left + dotSize / 2;
      endY = toDotRect.top - wrapRect.top;
    }
    const startControlPointOffset = 60;
    const controlPointOffset = 150;

    let path = "";

    if (connection.fromAnchor === "right") {
      path = `M ${startX} ${startY} C ${
        startX + startControlPointOffset
      } ${startY},`;
    } else if (connection.fromAnchor === "left") {
      path = `M ${startX} ${startY} C ${
        startX - startControlPointOffset
      } ${startY},`;
    } else if (connection.fromAnchor === "bottom") {
      path = `M ${startX} ${startY} C ${startX} ${
        startY + startControlPointOffset
      },`;
    } else if (connection.fromAnchor === "top") {
      path = `M ${startX} ${startY} C ${startX} ${
        startY - startControlPointOffset
      },`;
    }
    if (connection.toAnchor === "left") {
      path += `${endX - controlPointOffset} ${endY}, ${endX} ${endY}`;
    } else if (connection.toAnchor === "top") {
      path += `${endX} ${endY - controlPointOffset}, ${endX} ${endY}`;
    } else if (connection.toAnchor === "right") {
      path += `${endX + controlPointOffset} ${endY}, ${endX} ${endY}`;
    } else if (connection.toAnchor === "bottom") {
      path += `${endX} ${endY + controlPointOffset}, ${endX} ${endY}`;
    }
    return path;
  };

  // 批量计算路径
  useEffect(() => {
    if (connections.length) {
      const timer = setTimeout(() => {
        requestAnimationFrame(() => {
          const wrapEle = document.getElementById(wrapId);

          // 表盘绝对位置
          const wRect = wrapEle.getBoundingClientRect();

          const paths: LinePath[] = connections.map((item) => {
            return {
              connectionId: item.id,
              path: calcConnectPath(item, wrapEle, wRect),
            };
          });
          setLinePaths(paths);
        });
        clearTimeout(timer);
      }, 200);
    }
  }, [
    $.toKey(
      connections,
      blocks.map((item) => item.layout),
      refreshLinkLines
    ),
    wrapId,
  ]);
  return (
    <svg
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

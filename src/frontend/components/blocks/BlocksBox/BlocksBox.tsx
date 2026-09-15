import React, { useContext, useEffect, useMemo, useRef } from "react";
import { GridStack, GridStackNode } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import { ActionExecContext, BlockContext } from "contexts";
import { board as boardUtils, block } from "utils";
import classNames from "classnames";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { Block as CBlock } from "components";
import {
  onUpdateBlocks,
  onRefreshLinkLines,
  onHoverBlock,
  onCancelHover,
} from "reducers/board/boardSlice";
import {
  onNewBlock,
  onQuickAddDroppedBlock,
  onShowAdd,
} from "reducers/block/blockEditSlice";
import { onOpenQuickInput } from "reducers/block/quickInputSlice";

import styles from "./BlocksBox.less";
import { isEmpty, isEqual, uniqBy, debounce, last } from "lodash";
import { useSafeState } from "ahooks";
import { BlockType } from "enums";

interface BlocksBoxProps {
  cols: number;
  boardId: string;
  blockId: string;
  onUpdateWBox: (box: BlockOptions.ItemsBox) => void;
  wBox: BlockOptions.ItemsBox;
  allowDrop?: boolean;
  canDropType?: (type: Block.BlockType) => boolean;
  canDropExistingWidget?: (widget: Block.Item) => boolean;
  readonly?: boolean;
  inConfig?: boolean;
  blocksOverride?: Block.Item[];
  /** 折叠时不从 wBox 中隐藏这些分组自身的子组件（避免 GridStack removed 误删归属） */
  excludeCollapsedGroupIds?: string[];
}

// 组件盒子 用于容器，页签，场景等等
const BlocksBox = (props: BlocksBoxProps) => {
  const {
    boardId,
    cols,
    wBox,
    onUpdateWBox,
    blockId,
    allowDrop,
    canDropType,
    canDropExistingWidget,
    readonly,
    inConfig,
    blocksOverride,
    excludeCollapsedGroupIds,
  } = props;
  const board = useAppSelector(
    (state) => state.board?.boards?.find((b) => b.id === boardId),
    isEqual,
  );
  const boards = useAppSelector((state) => state.board.boards);
  const {
    rowHeight,
    wrapId,
    allLinklines,
    readonly: contextReadonly,
  } = useContext(BlockContext);
  const actionExec = useContext(ActionExecContext);
  const readonlyMode = !!readonly || !!contextReadonly;
  const dropDisabled = allowDrop === false;
  const readonlyModeRef = useRef(readonlyMode);
  readonlyModeRef.current = readonlyMode;
  const dropDisabledRef = useRef(dropDisabled);
  dropDisabledRef.current = dropDisabled;
  const dispatch = useAppDispatch();
  const onUpdateWBoxRef = useRef(onUpdateWBox);
  onUpdateWBoxRef.current = onUpdateWBox;
  const [dragging, setDragging] = useSafeState(false);

  const gridRef = useRef<GridStack | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const allWidgets = useMemo(() => {
    if (blocksOverride) {
      return blocksOverride;
    }
    if (actionExec?.blocksOverride) {
      return actionExec.blocksOverride;
    }
    return board?.blocks || [];
  }, [actionExec?.blocksOverride, board?.blocks, blocksOverride]);
  const allWidgetsRef = useRef(allWidgets);
  allWidgetsRef.current = allWidgets;
  const boardsRef = useRef(boards);
  boardsRef.current = boards;
  const wBoxRef = useRef(wBox);
  wBoxRef.current = wBox;
  const skipPositionSync = useRef(false);
  // 标记：被 GridStack 跨网格拖走的 widget ID（React 需要跳过这些 widget 的 GridStack 移除操作）
  const gridRemovedIdsRef = useRef<Set<string>>(new Set());
  const draggingOutIdRef = useRef<string | null>(null);
  const pendingDragOutIdRef = useRef<string | null>(null);
  const prevDisplayWidgetsRef = useRef<Block.Item[]>([]);

  const draggingBlockId = useAppSelector((state) => {
    let draggingId = state.board.draggingBlockId || "";
    if (draggingId.startsWith(boardId)) {
      return last(draggingId.split("_")) || "";
    }
    return draggingId;
  }, isEqual);

  // 当前box下的所有卡片（仅 wBox 直接子项；分组子卡片由 Group 内部 BlocksBox 渲染）
  const widgets = useMemo(() => {
    const blockIds = wBox.blocks
      ?.filter((rel) => rel.id !== blockId)
      ?.map((rel) => rel.id);

    return allWidgets.filter((item) => blockIds?.includes(item.id));
  }, [allWidgets, wBox, blockId]);
  const widgetsRef = useRef(widgets);
  widgetsRef.current = widgets;

  // 显示的widgets
  const displayWidgets = useMemo(() => {
    return block.filterHideGroupBlocks(
      allWidgets,
      widgets,
      excludeCollapsedGroupIds,
    );
  }, [allWidgets, excludeCollapsedGroupIds, widgets]);

  // 初始化 GridStack
  useEffect(() => {
    if (!containerRef.current || gridRef.current) return;

    const grid = GridStack.init(
      {
        column: cols,
        cellHeight: rowHeight,
        margin: 2,
        float: false,
        handle: ".draggableField_" + wBox?.id,
        acceptWidgets: () =>
          !readonlyModeRef.current && !dropDisabledRef.current,
        animate: false,
        staticGrid: readonlyMode,
        alwaysShowResizeHandle: !readonlyMode,
        minRow: 0,
        sizeToContent: false,
        subGridDynamic: false,
      },
      containerRef.current,
    );

    gridRef.current = grid;

    const container = containerRef.current;
    const origRemoveChild = container.removeChild.bind(container);
    container.removeChild = function (child: Node): Node {
      if (!container.contains(child)) {
        return child;
      }
      return origRemoveChild(child);
    } as typeof container.removeChild;

    const origInsertBefore = container.insertBefore.bind(container);
    container.insertBefore = function (
      newChild: Node,
      refChild: Node | null,
    ): Node {
      if (refChild && !container.contains(refChild)) {
        return origInsertBefore(newChild, null);
      }
      return origInsertBefore(newChild, refChild);
    } as typeof container.insertBefore;

    // 拖拽/缩放结束时同步到 Redux & 清理状态
    const syncToRedux = () => {
      if (readonlyMode) return;
      skipPositionSync.current = true;
      const dragOutId = draggingOutIdRef.current || pendingDragOutIdRef.current;
      const nodes = grid.save(false) as GridStackNode[];
      const currentAllWidgets = allWidgetsRef.current;
      const currentWBox = wBoxRef.current;
      const isDraggingOut =
        !!dragOutId &&
        !nodes.some((n) => n.id === dragOutId) &&
        currentWBox.blocks.some((w) => w.id === dragOutId);

      // 跨网格拖出：交由目标网格统一更新归属与位置，避免用陈旧快照覆盖整份 widgets - AgentCode
      if (isDraggingOut) {
        draggingOutIdRef.current = null;
        pendingDragOutIdRef.current = null;
        setDragging(false);
        dispatch(onCancelHover({}));
        requestAnimationFrame(() => {
          skipPositionSync.current = false;
        });
        return;
      }

      let nextWidgets = currentAllWidgets;
      if (!isEmpty(nodes)) {
        nextWidgets = currentAllWidgets.map((item) => {
          const node = nodes.find((n) => n.id === item.id);
          if (node) {
            return {
              ...item,
              layout: {
                x: node.x ?? item?.layout?.x ?? 0,
                y: node.y ?? item?.layout?.y ?? 0,
                w: node.w ?? item?.layout?.w ?? 1,
                h: node.h ?? item?.layout?.h ?? 1,
              },
            };
          }
          return item;
        });
      }

      const newBox = {
        ...currentWBox,
        blocks: nodes
          .map((n) => ({ id: n.id! }))
          .filter((w) => w.id !== blockId),
      };

      if ($.toKey(nextWidgets) !== $.toKey(currentAllWidgets)) {
        dispatch(onUpdateBlocks(nextWidgets));
      }
      if ($.toKey(newBox) !== $.toKey(currentWBox)) {
        onUpdateWBoxRef.current(newBox);
      }
      draggingOutIdRef.current = null;
      pendingDragOutIdRef.current = null;
      setDragging(false);
      dispatch(onCancelHover({}));
      requestAnimationFrame(() => {
        skipPositionSync.current = false;
      });
    };

    grid.on("dragstop", syncToRedux);
    grid.on("resizestop", syncToRedux);

    // 拖拽开始
    grid.on("dragstart", (_event: Event, el: HTMLElement) => {
      if (readonlyMode) return;
      const node = (el as any).gridstackNode as GridStackNode | undefined;
      const w = allWidgetsRef.current.find((item) => item.id === node?.id);
      setDragging(true);
      draggingOutIdRef.current = node?.id || null;
      pendingDragOutIdRef.current = node?.id || null;
      dispatch(onHoverBlock(w));
    });

    // 拖入处理
    grid.on(
      "dropped",
      async (
        _event: Event,
        _prevNode: GridStackNode,
        newNode: GridStackNode,
      ) => {
        if (readonlyMode || !boardId) return;

        // 从gridstackNode的自定义属性读取组件信息
        let widgetType = (newNode as any).widgetType;
        const w = allWidgetsRef.current.find((w) => w.id === newNode?.id);
        widgetType = widgetType || w?.type;

        if (!widgetType) return;
        const widgetSubType = (newNode as any).widgetSubType;
        const widgetName =
          (newNode as any).widgetName || w?.title || w?.defaultTitle;
        const sourceType = (newNode as any).sourceType;
        const sourceBoardId = (newNode as any).sourceBoardId;

        // 在移除插入元素前，先采集本盒子内所有节点位置（含被挤动的同级卡片）- AgentCode
        const droppedNodes = grid.save(false) as GridStackNode[];

        // 移除GridStack插入的sidebar clone元素（React会自行渲染新widget）
        const insertedEl = (newNode as any).el;
        const droppedCloneId = newNode.id;
        if (droppedCloneId) {
          gridRemovedIdsRef.current.add(droppedCloneId);
        }
        if (insertedEl) {
          grid.removeWidget(insertedEl, true, false);
        }

        // 关闭侧边栏添加面板
        dispatch(onShowAdd(false));

        const currentWBox = wBoxRef.current;
        const currentAllWidgets = allWidgetsRef.current;
        const currentBoards = boardsRef.current;
        const stopDrag = () => {
          setDragging(false);
          dispatch(onCancelHover({}));
        };

        // 从文件拖入
        if (sourceType === "file" && sourceBoardId) {
          const sourceBoard =
            currentBoards.find((item) => item.id === sourceBoardId) ||
            (
              await $.post<Blocksboard.Details>("app/board/fetchBoard", {
                id: sourceBoardId,
              })
            ).data;
          const sourceWidgets = sourceBoard?.blocks || [];
          const sourceBoardWidgets = block.filterBoardBlocks(sourceWidgets);
          if (!sourceBoardWidgets.length) {
            stopDrag();
            return;
          }
          if (
            canDropType &&
            sourceBoardWidgets.find((item) => !canDropType(item.type as BlockType))
          ) {
            stopDrag();
            return;
          }
          if (
            canDropExistingWidget &&
            sourceBoardWidgets.find((item) => !canDropExistingWidget(item))
          ) {
            stopDrag();
            return;
          }
          const cloned = block.cloneBlocksForImport(sourceWidgets, boardId);
          const rootIds = new Set(cloned.rootBlockIds);
          const xList = sourceBoardWidgets.map((item) => item?.layout?.x || 0);
          const yList = sourceBoardWidgets.map((item) => item?.layout?.y || 0);
          const minX = Math.min(...xList);
          const minY = Math.min(...yList);
          const droppedWidgets = cloned.blocks.map((item) => {
            if (!rootIds.has(item.id)) {
              return item;
            }
            return {
              ...item,
              layout: {
                ...item.layout,
                x: (item?.layout?.x || 0) - minX + (newNode.x || 0),
                y: (item?.layout?.y || 0) - minY + (newNode.y || 0),
              },
            };
          });
          dispatch(onUpdateBlocks(currentAllWidgets.concat(droppedWidgets)));
          const newBox = {
            ...currentWBox,
            blocks: uniqBy(
              currentWBox.blocks
                .concat(cloned.rootBlockIds.map((id) => ({ id })))
                .filter((w) => w.id !== blockId),
              "id",
            ),
          };
          onUpdateWBoxRef.current(newBox);
          stopDrag();
          return;
        }

        if (canDropType && !canDropType(widgetType)) {
          stopDrag();
          return;
        }

        const existingWidget = currentAllWidgets.find(
          (w) => w.id === newNode?.id,
        );
        const isNewWidget = !!widgetSubType && !existingWidget;
        if (isNewWidget) {
          const nextWidgets = uniqBy(
            currentWBox.blocks.concat({ id: "new" }),
            "id",
          );
          const newBox = {
            ...currentWBox,
            blocks: nextWidgets.filter((w) => w.id !== blockId),
          };

          onUpdateWBoxRef.current(newBox);
        }

        const newWidgetLayout = {
          i: "new",
          x: newNode.x || 0,
          y: newNode.y || 0,
          w: newNode.w || 1,
          h: newNode.h || 1,
        };

        if (widgetType === BlockType.functionRender) {
          dispatch(
            onQuickAddDroppedBlock({
              layout: newWidgetLayout,
              type: widgetType,
              boardId: boardId,
              subType: widgetSubType,
              name: widgetName,
            }),
          );
        } else if (isNewWidget) {
          dispatch(
            onNewBlock({
              layout: newWidgetLayout,
              type: widgetType,
              boardId: boardId,
              subType: widgetSubType,
              name: widgetName,
            }),
          );
        } else {
          // 如果不是新组件，更新组件位置和所属关系
          const droppedWidgetId = newNode.id;
          const droppedWidget = currentAllWidgets.find(
            (w) => w.id === droppedWidgetId,
          );
          if (droppedWidget?.type === BlockType.group) {
            const groupChildrenIds = block.getAllChildrenBlockIds(
              currentAllWidgets,
              [droppedWidgetId],
            );
            if (groupChildrenIds.includes(blockId)) {
              stopDrag();
              return;
            }
          }
          // 清楚拖拽组件以前的所属关系
          const updatedWidgets = block.transferBox(
            currentAllWidgets,
            droppedWidgetId,
            (prevWBox) => {
              return {
                ...prevWBox,
                blocks: prevWBox.blocks.filter((w) => w.id !== droppedWidgetId),
              };
            },
          );
          const finalWidgets = block
            .transferBoxByBoxId(updatedWidgets, currentWBox.id, (preWBox) => {
              return {
                ...preWBox,
                blocks: preWBox.blocks.concat({ id: droppedWidgetId }),
              };
            })
            .map((item) => {
              const node = droppedNodes.find((n) => n.id === item.id);
              if (!node) {
                return item;
              }
              return {
                ...item,
                layout: {
                  x: node.x ?? item?.layout?.x ?? 0,
                  y: node.y ?? item?.layout?.y ?? 0,
                  w: node.w ?? item?.layout?.w ?? 1,
                  h: node.h ?? item?.layout?.h ?? 1,
                },
              };
            });
          dispatch(onUpdateBlocks(finalWidgets));
        }
        stopDrag();
      },
    );

    grid.on("removed", (_event: Event, items: GridStackNode[]) => {
      const removedIds: string[] = [];
      items.forEach((item) => {
        if (item.id) {
          removedIds.push(item.id);
        }
      });

      if (removedIds.length === 0) return;

      gridRemovedIdsRef.current = new Set([
        ...gridRemovedIdsRef.current,
        ...removedIds,
      ]);

      const isCrossGridDrag = removedIds.some(
        (id) =>
          id === draggingOutIdRef.current || id === pendingDragOutIdRef.current,
      );
      if (isCrossGridDrag) {
        return;
      }

      const currentWBox = wBoxRef.current;
      const newBoxWidgets = currentWBox.blocks.filter(
        (w) => !removedIds.includes(w.id),
      );
      if (newBoxWidgets.length !== currentWBox.blocks.length) {
        const newBox = {
          ...currentWBox,
          blocks: newBoxWidgets.filter((w) => w.id !== blockId),
        };
        onUpdateWBoxRef.current(newBox);
      }
    });

    return () => {
      if (container) {
        container.removeChild = origRemoveChild;
        container.insertBefore = origInsertBefore;
      }
      gridRef.current?.destroy(false);
      gridRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 更新 readonly 模式
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    if (readonlyMode) {
      grid.setStatic(true);
    } else {
      grid.setStatic(false);
    }
  }, [readonlyMode]);

  // 当 widget 增删时：注册新元素 / 移除旧元素
  const prevWidgetIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const currentIds = new Set(displayWidgets.map((w) => w.id));
    const prevIds = prevWidgetIdsRef.current;

    // 移除已不存在的 widget
    prevIds.forEach((id) => {
      if (!currentIds.has(id)) {
        if (gridRemovedIdsRef.current.has(id)) {
          gridRemovedIdsRef.current.delete(id);
          return;
        }
        const el = grid
          .getGridItems()
          .find((el) => (el as any).gridstackNode?.id === id);
        if (el) {
          grid.removeWidget(el, false, false);
        }
      }
    });

    // 注册新增的 widget（React 已渲染 DOM，让 GridStack 识别）
    displayWidgets.forEach((w) => {
      if (!prevIds.has(w.id)) {
        const el = containerRef.current?.querySelector<HTMLElement>(
          `[data-widget-id="${w.id}"]`,
        );
        if (el) {
          const savedTransition = el.style.transition;
          el.style.transition = "none";
          grid.makeWidget(el);
          if (block.isGroupBlock(w)) {
            grid.update(el, {
              noResize: !boardUtils.isResizableBlock(w.type),
              minH: boardUtils.getGroupGridMinH(w),
              maxH: boardUtils.getBlockMaxH(BlockType.group),
            });
          }
          void el.offsetHeight;
          el.style.transition = savedTransition;
        }
      }
    });

    prevWidgetIdsRef.current = currentIds;
  }, [displayWidgets]);

  const widgetsGridLockKey = useMemo(() => {
    return displayWidgets
      .map((w) => {
        if (!block.isGroupBlock(w)) {
          return `${w.id}:0`;
        }
        return `${w.id}:${w.options?.group?.expand ? 1 : 0}`;
      })
      .join("|");
  }, [displayWidgets]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    displayWidgets.forEach((w) => {
      const el = grid
        .getGridItems()
        .find((item) => (item as any).gridstackNode?.id === w.id);
      if (!el) return;
      if (block.isGroupBlock(w)) {
        grid.update(el, {
          noResize: !boardUtils.isResizableBlock(w.type),
          minH: boardUtils.getGroupGridMinH(w),
          maxH: boardUtils.getBlockMaxH(BlockType.group),
        });
        return;
      }
      grid.update(el, {
        noResize: !boardUtils.isResizableBlock(w.type),
      });
    });
  }, [widgetsGridLockKey, displayWidgets]);

  // 当位置从外部变更时（非拖拽/缩放），同步到 GridStack
  const widgetsPosKey = useMemo(() => {
    return displayWidgets
      .map(
        (w) =>
          `${w.id}:${w?.layout?.x},${w?.layout?.y},${w?.layout?.w},${w?.layout?.h}`,
      )
      .join("|");
  }, [displayWidgets]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || skipPositionSync.current || readonlyMode) return;

    const syncWidgets = block.sortBlocksForGridSync(
      displayWidgets,
      prevDisplayWidgetsRef.current,
    );
    prevDisplayWidgetsRef.current = displayWidgets;

    grid.batchUpdate(true);
    syncWidgets.forEach((w) => {
      const el = grid
        .getGridItems()
        .find((el) => (el as any).gridstackNode?.id === w.id);
      if (el) {
        const node = (el as any).gridstackNode as GridStackNode;
        const pos = w.layout || {};
        if (
          node.x !== pos.x ||
          node.y !== pos.y ||
          node.w !== pos.w ||
          node.h !== pos.h
        ) {
          grid.update(el, {
            x: pos.x ?? 0,
            y: pos.y ?? 0,
            w: pos.w ?? 1,
            h: pos.h ?? 1,
          });
        }
      }
    });
    grid.batchUpdate(false);
  }, [widgetsPosKey, displayWidgets]);

  // 滑动时更新Linklines位置
  const handleScroll = debounce(() => {
    if (readonlyMode) {
      return;
    }
    dispatch(onRefreshLinkLines(boardId));
  }, 100);

  // 双击容器空白区域唤起快捷输入（双击子卡片仍冒泡至看板编辑）
  const handleGridDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    // 预览/配置/只读场景不启用快捷创建
    if (
      readonlyMode ||
      inConfig ||
      blocksOverride ||
      actionExec?.blocksOverride
    ) {
      return;
    }
    if (!boardId || !wBox?.id) return;
    e.stopPropagation();
    dispatch(
      onOpenQuickInput({
        boardId,
        wBoxId: wBox.id,
        position: { x: e.clientX, y: e.clientY },
      }),
    );
  };

  return (
    <div
      onScroll={handleScroll}
      className={classNames(styles.box, { [styles.dragging]: dragging })}
    >
      <div
        ref={containerRef}
        className={classNames("grid-stack", styles.container)}
        onDoubleClick={handleGridDoubleClick}
      >
        {displayWidgets.map((item) => {
          const pos = item.layout || {};
          const isGroup = block.isGroupBlock(item);
          return (
            <div
              key={item.id}
              className="grid-stack-item"
              data-widget-id={item.id}
              gs-id={item.id}
              gs-x={pos.x ?? 0}
              gs-y={pos.y ?? 0}
              gs-w={pos.w ?? 1}
              gs-h={pos.h ?? 1}
              gs-min-h={isGroup ? boardUtils.getGroupGridMinH(item) : undefined}
              gs-max-h={
                isGroup ? boardUtils.getBlockMaxH(BlockType.group) : undefined
              }
              gs-no-resize={
                !boardUtils.isResizableBlock(item.type) || undefined
              }
            >
              <div className="grid-stack-item-content">
                <CBlock
                  item={item}
                  boardId={boardId}
                  wrapId={wrapId}
                  rowHeight={rowHeight}
                  allLinklines={allLinklines}
                  draggableField={"draggableField_" + wBox?.id}
                  inConfig={inConfig}
                  readonly={readonlyMode}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default BlocksBox;

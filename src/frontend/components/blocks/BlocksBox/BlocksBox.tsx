import React, { useContext, useEffect, useMemo, useRef } from "react";
import { GridStack, GridStackNode } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import { ActionExecContext, BlockContext, TimeContext } from "contexts";
import { board as boardUtils, block, gridstackDrag } from "utils";
import { setBoardCanvasTime } from "@/utils/boardCanvasTime";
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
  onUpdateConfigTime,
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
  onUpdateBox: (box: BlockOptions.ItemsBox) => void;
  box: BlockOptions.ItemsBox;
  allowDrop?: boolean;
  canDropType?: (type: Block.BlockType) => boolean;
  canDropExistingBlock?: (block: Block.Item) => boolean;
  readonly?: boolean;
  inConfig?: boolean;
  blocksOverride?: Block.Item[];
  /** 折叠时不从 box 中隐藏这些分组自身的子组件（避免 GridStack removed 误删归属） */
  excludeCollapsedGroupIds?: string[];
}

// 组件盒子 用于容器，页签，场景等等
const BlocksBox = (props: BlocksBoxProps) => {
  const {
    boardId,
    cols,
    box,
    onUpdateBox,
    blockId,
    allowDrop,
    canDropType,
    canDropExistingBlock,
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
  const onUpdateBoxRef = useRef(onUpdateBox);
  onUpdateBoxRef.current = onUpdateBox;
  const [dragging, setDragging] = useSafeState(false);

  const gridRef = useRef<GridStack | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const allBlocks = useMemo(() => {
    if (blocksOverride) {
      return blocksOverride;
    }
    if (actionExec?.blocksOverride) {
      return actionExec.blocksOverride;
    }
    return board?.blocks || [];
  }, [actionExec?.blocksOverride, board?.blocks, blocksOverride]);
  const allBlocksRef = useRef(allBlocks);
  allBlocksRef.current = allBlocks;
  const boardsRef = useRef(boards);
  boardsRef.current = boards;
  const boxRef = useRef(box);
  boxRef.current = box;
  const timeContext = useContext(TimeContext);
  const timeContextRef = useRef(timeContext);
  timeContextRef.current = timeContext;
  useEffect(() => {
    if (
      inConfig ||
      !boardId ||
      (!timeContext.relativeTime &&
        !timeContext.startTime &&
        !timeContext.endTime)
    ) {
      return;
    }
    setBoardCanvasTime(boardId, {
      startTime: timeContext.startTime || "",
      endTime: timeContext.endTime || "",
      relativeTime: timeContext.relativeTime || "",
    });
  }, [
    boardId,
    inConfig,
    timeContext.startTime,
    timeContext.endTime,
    timeContext.relativeTime,
  ]);
  const skipPositionSync = useRef(false);
  // 标记：被 GridStack 跨网格拖走的 block ID（React 需要跳过这些 block 的 GridStack 移除操作）
  const gridRemovedIdsRef = useRef<Set<string>>(new Set());
  const draggingOutIdRef = useRef<string | null>(null);
  const pendingDragOutIdRef = useRef<string | null>(null);
  const prevDisplayBlocksRef = useRef<Block.Item[]>([]);

  const draggingBlockId = useAppSelector((state) => {
    let draggingId = state.board.draggingBlockId || "";
    if (draggingId.startsWith(boardId)) {
      return last(draggingId.split("_")) || "";
    }
    return draggingId;
  }, isEqual);

  // 当前box下的所有卡片（仅 box 直接子项；分组子卡片由 Group 内部 BlocksBox 渲染）
  const blocks = useMemo(() => {
    const blockIds = box.blocks
      ?.filter((rel) => rel.id !== blockId)
      ?.map((rel) => rel.id);

    return allBlocks.filter((item) => blockIds?.includes(item.id));
  }, [allBlocks, box, blockId]);

  // 显示的 blocks
  const displayBlocks = useMemo(() => {
    return block.filterHideGroupBlocks(
      allBlocks,
      blocks,
      excludeCollapsedGroupIds,
    );
  }, [allBlocks, excludeCollapsedGroupIds, blocks]);

  // 初始化 GridStack
  useEffect(() => {
    if (!containerRef.current || gridRef.current) return;

    const grid = GridStack.init(
      {
        column: cols,
        cellHeight: rowHeight,
        margin: 2,
        float: false,
        handle: ".draggableField_" + box?.id,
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
      try {
        const dragOutId =
          draggingOutIdRef.current || pendingDragOutIdRef.current;
        const nodes = grid.save(false) as GridStackNode[];
        const currentAllBlocks = allBlocksRef.current;
        const currentBox = boxRef.current;
        const isDraggingOut =
          !!dragOutId &&
          !nodes.some((n) => n.id === dragOutId) &&
          currentBox.blocks.some((rel) => rel.id === dragOutId);

        // 跨网格拖出：交由目标网格统一更新归属与位置，避免用陈旧快照覆盖整份 blocks - AgentCode
        if (isDraggingOut) {
          draggingOutIdRef.current = null;
          pendingDragOutIdRef.current = null;
          setDragging(false);
          dispatch(onCancelHover({}));
          return;
        }

        let nextBlocks = currentAllBlocks;
        if (!isEmpty(nodes)) {
          nextBlocks = currentAllBlocks.map((item) => {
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
          ...currentBox,
          blocks: nodes
            .map((n) => ({ id: n.id! }))
            .filter((rel) => rel.id !== blockId),
        };

        if ($.toKey(nextBlocks) !== $.toKey(currentAllBlocks)) {
          dispatch(onUpdateBlocks(nextBlocks));
        }
        if ($.toKey(newBox) !== $.toKey(currentBox)) {
          onUpdateBoxRef.current(newBox);
        }
        draggingOutIdRef.current = null;
        pendingDragOutIdRef.current = null;
        setDragging(false);
        dispatch(onCancelHover({}));
      } catch {
        draggingOutIdRef.current = null;
        pendingDragOutIdRef.current = null;
        setDragging(false);
        dispatch(onCancelHover({}));
      } finally {
        requestAnimationFrame(() => {
          skipPositionSync.current = false;
        });
      }
    };

    grid.on("dragstop", syncToRedux);
    grid.on("resizestop", syncToRedux);

    // 拖拽开始
    grid.on("dragstart", (_event: Event, el: HTMLElement) => {
      if (readonlyMode) return;
      const node = (el as any).gridstackNode as GridStackNode | undefined;
      const b = allBlocksRef.current.find((item) => item.id === node?.id);
      setDragging(true);
      draggingOutIdRef.current = node?.id || null;
      pendingDragOutIdRef.current = node?.id || null;
      dispatch(onHoverBlock(b));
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
        let blockType = (newNode as any).blockType;
        const b = allBlocksRef.current.find((item) => item.id === newNode?.id);
        blockType = blockType || b?.type;

        if (!blockType) return;
        const blockSubType = (newNode as any).blockSubType;
        const blockName =
          (newNode as any).blockName || b?.title || b?.defaultTitle;
        const sourceType = (newNode as any).sourceType;
        const sourceBoardId = (newNode as any).sourceBoardId;

        // 在移除插入元素前，先采集本盒子内所有节点位置（含被挤动的同级卡片）- AgentCode
        const droppedNodes = grid.save(false) as GridStackNode[];

        // 移除GridStack插入的sidebar clone元素（React会自行渲染新block）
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

        const currentBox = boxRef.current;
        const currentAllBlocks = allBlocksRef.current;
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
          const sourceBlocks = sourceBoard?.blocks || [];
          const sourceBoardBlocks = block.filterBoardBlocks(sourceBlocks);
          if (!sourceBoardBlocks.length) {
            stopDrag();
            return;
          }
          if (
            canDropType &&
            sourceBoardBlocks.find(
              (item) => !canDropType(item.type as BlockType),
            )
          ) {
            stopDrag();
            return;
          }
          if (
            canDropExistingBlock &&
            sourceBoardBlocks.find((item) => !canDropExistingBlock(item))
          ) {
            stopDrag();
            return;
          }
          const cloned = block.cloneBlocksForImport(sourceBlocks, boardId);
          const rootIds = new Set(cloned.rootBlockIds);
          const xList = sourceBoardBlocks.map((item) => item?.layout?.x || 0);
          const yList = sourceBoardBlocks.map((item) => item?.layout?.y || 0);
          const minX = Math.min(...xList);
          const minY = Math.min(...yList);
          const droppedBlocks = cloned.blocks.map((item) => {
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
          dispatch(onUpdateBlocks(currentAllBlocks.concat(droppedBlocks)));
          const newBox = {
            ...currentBox,
            blocks: uniqBy(
              currentBox.blocks
                .concat(cloned.rootBlockIds.map((id) => ({ id })))
                .filter((rel) => rel.id !== blockId),
              "id",
            ),
          };
          onUpdateBoxRef.current(newBox);
          stopDrag();
          return;
        }

        if (canDropType && !canDropType(blockType)) {
          stopDrag();
          return;
        }

        const existingBlock = currentAllBlocks.find(
          (item) => item.id === newNode?.id,
        );
        const isNewBlock = !!blockSubType && !existingBlock;
        if (isNewBlock) {
          const nextRels = uniqBy(
            currentBox.blocks.concat({ id: "new" }),
            "id",
          );
          const newBox = {
            ...currentBox,
            blocks: nextRels.filter((rel) => rel.id !== blockId),
          };

          onUpdateBoxRef.current(newBox);
        }

        const newBlockLayout = {
          i: "new",
          x: newNode.x || 0,
          y: newNode.y || 0,
          w: newNode.w || 1,
          h: newNode.h || 1,
        };

        if (blockType === BlockType.functionRender) {
          dispatch(
            onQuickAddDroppedBlock({
              layout: newBlockLayout,
              type: blockType,
              boardId: boardId,
              subType: blockSubType,
              name: blockName,
            }),
          );
        } else if (isNewBlock) {
          dispatch(
            onNewBlock({
              layout: newBlockLayout,
              type: blockType,
              boardId: boardId,
              subType: blockSubType,
              name: blockName,
            }),
          );
          const { startTime, endTime, relativeTime } = timeContextRef.current;
          dispatch(onUpdateConfigTime({ startTime, endTime, relativeTime }));
        } else {
          // 如果不是新组件，更新组件位置和所属关系
          const droppedBlockId = newNode.id;
          const droppedBlock = currentAllBlocks.find(
            (item) => item.id === droppedBlockId,
          );
          if (droppedBlock?.type === BlockType.group) {
            const groupChildrenIds = block.getAllChildrenBlockIds(
              currentAllBlocks,
              [droppedBlockId],
            );
            if (groupChildrenIds.includes(blockId)) {
              stopDrag();
              return;
            }
          }
          // 清楚拖拽组件以前的所属关系
          const updatedBlocks = block.transferBox(
            currentAllBlocks,
            droppedBlockId,
            (prevBox) => {
              return {
                ...prevBox,
                blocks: prevBox.blocks.filter(
                  (rel) => rel.id !== droppedBlockId,
                ),
              };
            },
          );
          const finalBlocks = block
            .transferBoxByBoxId(updatedBlocks, currentBox.id, (preBox) => {
              return {
                ...preBox,
                blocks: preBox.blocks.concat({ id: droppedBlockId }),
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
          dispatch(onUpdateBlocks(finalBlocks));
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

      const currentBox = boxRef.current;
      const newBoxRels = currentBox.blocks.filter(
        (rel) => !removedIds.includes(rel.id),
      );
      if (newBoxRels.length !== currentBox.blocks.length) {
        const newBox = {
          ...currentBox,
          blocks: newBoxRels.filter((rel) => rel.id !== blockId),
        };
        onUpdateBoxRef.current(newBox);
      }
    });

    return () => {
      if (container) {
        container.removeChild = origRemoveChild;
        container.insertBefore = origInsertBefore;
      }
      const currentGrid = gridRef.current;
      // 嵌套网格卸载时父网格可能已先 destroy（opts 被删除），
      // 子网格 removeAll 会回调 parentGridNode.grid.opts.sizeToContent 导致报错，需先断开父子关联
      if (currentGrid?.parentGridNode) {
        delete currentGrid.parentGridNode.subGrid;
        delete currentGrid.parentGridNode;
      }
      currentGrid?.destroy(false);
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

  // 当 block 增删时：注册新元素 / 移除旧元素
  const prevBlockIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const currentIds = new Set(displayBlocks.map((b) => b.id));
    const prevIds = prevBlockIdsRef.current;

    // 移除已不存在的 block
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

    // 注册新增的 block（React 已渲染 DOM，让 GridStack 识别）
    displayBlocks.forEach((b) => {
      if (!prevIds.has(b.id)) {
        const el = containerRef.current?.querySelector<HTMLElement>(
          `[data-block-id="${b.id}"]`,
        );
        if (el) {
          const savedTransition = el.style.transition;
          el.style.transition = "none";
          grid.makeWidget(el);
          if (block.isGroupBlock(b)) {
            grid.update(el, {
              noResize: !boardUtils.isResizableBlock(b.type),
              minH: boardUtils.getGroupGridMinH(b),
              maxH: boardUtils.getBlockMaxH(BlockType.group),
            });
          }
          void el.offsetHeight;
          el.style.transition = savedTransition;
        }
      }
    });

    prevBlockIdsRef.current = currentIds;
  }, [displayBlocks]);

  // 切换图表类型会 remount BlockFrame/FrameTitle（拖动手柄 DOM 被替换），
  // GridStack 仍绑在旧节点上导致无法拖动；仅在类型变化时强制重建。
  // 注意：不要依赖 displayBlocks——每次拖拽同步位置都会变，强制销毁 DD 易与
  // GridStack 全局 mouseHandled 锁竞态，表现为全部卡片突然无法拖动。
  const blocksTypeKey = useMemo(() => {
    return displayBlocks.map((b) => `${b.id}:${b.type}`).join("|");
  }, [displayBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || readonlyMode) return;

    displayBlocks.forEach((b) => {
      const el = grid
        .getGridItems()
        .find((item) => (item as any).gridstackNode?.id === b.id);
      if (el) {
        grid.prepareDragDrop(el, true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksTypeKey, readonlyMode]);

  // 兜底清理 GridStack 全局拖拽锁（嵌套网格与主网格共用 DDManager）
  useEffect(() => {
    gridstackDrag.ensureGridStackDragLockGuard();
  }, []);

  const blocksGridLockKey = useMemo(() => {
    return displayBlocks
      .map((b) => {
        if (!block.isGroupBlock(b)) {
          return `${b.id}:0`;
        }
        return `${b.id}:${b.options?.group?.expand ? 1 : 0}`;
      })
      .join("|");
  }, [displayBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    displayBlocks.forEach((b) => {
      const el = grid
        .getGridItems()
        .find((item) => (item as any).gridstackNode?.id === b.id);
      if (!el) return;
      if (block.isGroupBlock(b)) {
        grid.update(el, {
          noResize: !boardUtils.isResizableBlock(b.type),
          minH: boardUtils.getGroupGridMinH(b),
          maxH: boardUtils.getBlockMaxH(BlockType.group),
        });
        return;
      }
      grid.update(el, {
        noResize: !boardUtils.isResizableBlock(b.type),
      });
    });
  }, [blocksGridLockKey, displayBlocks]);

  // 当位置从外部变更时（非拖拽/缩放），同步到 GridStack
  const blocksPosKey = useMemo(() => {
    return displayBlocks
      .map(
        (b) =>
          `${b.id}:${b?.layout?.x},${b?.layout?.y},${b?.layout?.w},${b?.layout?.h}`,
      )
      .join("|");
  }, [displayBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || skipPositionSync.current || readonlyMode) return;

    const syncBlocks = block.sortBlocksForGridSync(
      displayBlocks,
      prevDisplayBlocksRef.current,
    );
    prevDisplayBlocksRef.current = displayBlocks;

    grid.batchUpdate(true);
    syncBlocks.forEach((b) => {
      const el = grid
        .getGridItems()
        .find((el) => (el as any).gridstackNode?.id === b.id);
      if (el) {
        const node = (el as any).gridstackNode as GridStackNode;
        const pos = b.layout || {};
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
  }, [blocksPosKey, displayBlocks]);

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
    if (!boardId || !box?.id) return;
    e.stopPropagation();
    dispatch(
      onOpenQuickInput({
        boardId,
        boxId: box.id,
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
        {displayBlocks.map((item) => {
          const pos = item.layout || {};
          const isGroup = block.isGroupBlock(item);
          return (
            <div
              key={item.id}
              className="grid-stack-item"
              data-block-id={item.id}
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
                  draggableField={"draggableField_" + box?.id}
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

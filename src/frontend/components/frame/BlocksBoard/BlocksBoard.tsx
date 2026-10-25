import React, {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useState,
} from "react";
import AutoSizer from "react-virtualized-auto-sizer";
import { GridStack, GridStackNode } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import styles from "./BlocksBoard.less";
import store, { useAppSelector, useAppDispatch } from "reducers/store";
import {
  onNewBlock,
  onQuickAddDroppedBlock,
  onShowAdd,
  onUpdateConfigTime,
} from "reducers/block/blockEditSlice";
import { onOpenQuickInput } from "reducers/block/quickInputSlice";
import { TimeContext } from "contexts";
import {
  onUpdateBlocks,
  onEditBoard,
  onHoverBlock,
  onCancelHover,
  onSaveBoard,
  onAcceptBoardSnapshot,
  wasBoardDirty,
} from "reducers/board/boardSlice";
import { clearRouteParams } from "reducers/router/routerSlice";
import { useBoardDetail, useI18n } from "hooks";
import { board as boardUtils, block, gridstackDrag } from "utils";
import { setBoardCanvasTime } from "@/utils/boardCanvasTime";
import classNames from "classnames";
import { Block as FBlock } from "components";
import { flatMap, isEqual, last } from "lodash";
import { LinklinesMask, BlockRightMenu, QuickInput } from "./components";
import { useEventListener } from "ahooks";
import { message } from "antd";
import { BlockType } from "enums";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";
import {
  buildImageBlock,
  collectImageFiles,
  hasFileDrag,
  uploadImageFile,
} from "@/utils/picCard";
import FileRightMenu from "@/components/frame/PrimarySideBar/components/FilesManage/components/FilesDirectory/components/FileItem/components/FileRightMenu/FileRightMenu";

// 栅格布局等分
const COLS_SPLIT = 24;

// 仪表Margin
const LAYOUT_MARGIN: [number, number] = [2, 2];

// 仪表行高
const ROW_HEIGHT = 8;

interface BlocksBoardProps {
  panel: WorkFrameState.SplitPanel;
  // 大屏展示时强制预览：只渲染，不进入编辑
  forcePreview?: boolean;
}

interface _BlocksBoardProps extends BlocksBoardProps {
  panelHeight: number;
}

// 组件面板
const _BlocksBoard = (props: _BlocksBoardProps) => {
  const { panel, panelHeight } = props;
  const boardId = useMemo(() => {
    const activeTab = panel?.tabs?.find(
      (item) => item.id === panel?.activeTabId,
    );
    return activeTab?.boardId;
  }, [$.toKey(panel)]);

  const { board } = useBoardDetail({ boardId: boardId });
  const boards = useAppSelector((state) => state.board.boards);
  const draggingBlockId = useAppSelector((state) => {
    let draggingId = state.board.draggingBlockId || "";
    if (draggingId.startsWith(boardId)) {
      return last(draggingId.split("_")) || "";
    }
    return draggingId;
  }, isEqual);
  const blocks = board?.blocks || [];
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const [fileDragOver, setFileDragOver] = useState(false);
  const boardHoverRef = useRef(false);
  const lastPointRef = useRef({ x: 0, y: 0 });
  const importingRef = useRef(false);
  const storedPreviewMode = useAppSelector(
    (state) => state.settings.previewMode,
  );
  const previewMode = !!props.forcePreview || storedPreviewMode;
  const previewModeRef = useRef(previewMode);
  previewModeRef.current = previewMode;
  const pasteSeqRef = useRef(0);
  const [pasteMenu, setPasteMenu] = useState<{
    seq: number;
    x: number;
    y: number;
    cellX: number;
    cellY: number;
  } | null>(null);

  const gridRef = useRef<GridStack | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const boardsRef = useRef(boards);
  boardsRef.current = boards;
  const timeContext = useContext(TimeContext);
  const timeContextRef = useRef(timeContext);
  timeContextRef.current = timeContext;
  useEffect(() => {
    if (!boardId) {
      return;
    }
    setBoardCanvasTime(boardId, {
      startTime: timeContext.startTime || "",
      endTime: timeContext.endTime || "",
      relativeTime: timeContext.relativeTime || "",
    });
  }, [
    boardId,
    timeContext.startTime,
    timeContext.endTime,
    timeContext.relativeTime,
  ]);
  // 标记：位置变更来自 GridStack 拖拽/缩放，不需要反向同步
  const skipPositionSync = useRef(false);
  // 标记：被 GridStack 跨网格拖走的 block ID（React 需要跳过这些 block 的 GridStack 移除操作）
  const gridRemovedIdsRef = useRef<Set<string>>(new Set());
  const draggingOutIdRef = useRef<string | null>(null);
  const prevBoardBlocksRef = useRef<Block.Item[]>([]);

  // 所有可显示在board上的卡片
  const boardBlocks = useMemo(() => {
    return block.filterBoardBlocks(blocks);
  }, [$.toKey(blocks)]);

  // 保存仪表
  const handleSaveBoard = () => {
    dispatch(onSaveBoard({ id: boardId }));
  };

  // 所有的连接线
  const allLinklines = useMemo(() => {
    return flatMap(blocks.map((w) => w.linkLines)).filter((item) => item);
  }, [blocks.map((w) => w.linkLines)]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const wrapWidth = wrapRef?.current?.clientWidth || 0;
  const wrapId = useMemo(() => {
    return panel.id + "_" + board?.id + "Wrap";
  }, [panel?.id, board?.id]);

  // 兜底清理 GridStack 全局拖拽锁，避免异常后全部卡片无法拖动
  useEffect(() => {
    gridstackDrag.ensureGridStackDragLockGuard();
  }, []);

  // 初始化 GridStack
  useEffect(() => {
    if (!containerRef.current || gridRef.current) return;

    const grid = GridStack.init(
      {
        column: COLS_SPLIT,
        cellHeight: ROW_HEIGHT,
        margin: LAYOUT_MARGIN[0],
        float: false,
        handle: ".draggableField",
        acceptWidgets: () => !previewModeRef.current,
        animate: false,
        staticGrid: previewModeRef.current,
        alwaysShowResizeHandle: true,
        minRow: Math.ceil(panelHeight / ROW_HEIGHT) - 1,
        sizeToContent: false,
        subGridDynamic: false,
      },
      containerRef.current,
    );

    gridRef.current = grid;

    const container = containerRef.current;
    const restoreGridDom = gridstackDrag.patchGridContainerDom(container);

    // 拖拽/缩放结束时同步到 Redux & 清理 hover 状态
    const syncToRedux = (_event?: Event, el?: HTMLElement) => {
      if (gridstackDrag.isForeignGridDrag(grid, el)) {
        return;
      }
      draggingOutIdRef.current = null;
      skipPositionSync.current = true;
      try {
        const nodes = grid.save(false) as GridStackNode[];
        const currentBlocks = blocksRef.current;
        let newBlocks = currentBlocks.map((item) => {
          const node = nodes.find((n) => n.id === item.id);
          if (node) {
            const nextH = block.isGroupBlock(item)
              ? (node.h ??
                item?.layout?.h ??
                boardUtils.getBlockMinH(BlockType.group))
              : (node.h ?? item?.layout?.h ?? 1);
            const nextGroupH =
              block.isGroupBlock(item) && item.options?.group?.expand
                ? block.saveGroupExpandedHeight(
                    nextH,
                    item.options?.group?.expandedH,
                  )
                : undefined;
            return {
              ...item,
              layout: {
                x: node.x ?? item?.layout?.x ?? 0,
                y: node.y ?? item?.layout?.y ?? 0,
                w: block.isGroupBlock(item)
                  ? boardUtils.getBlockW(BlockType.group)
                  : (node.w ?? item?.layout?.w ?? 1),
                h: nextH,
              },
              ...(nextGroupH !== undefined
                ? {
                    options: {
                      ...item.options,
                      group: {
                        ...item.options?.group,
                        expandedH: nextGroupH,
                      },
                    },
                  }
                : {}),
            };
          }
          return item;
        });

        const getBoardLevelIds = (items: Block.Item[]) =>
          new Set(block.filterBoardBlocks(items).map((w) => w.id));
        let boardLevelIds = getBoardLevelIds(newBlocks);
        nodes.forEach((node) => {
          const nodeId = node.id;
          if (!nodeId || boardLevelIds.has(nodeId)) {
            return;
          }
          newBlocks = block.transferBox(newBlocks, nodeId, (prevWBox) => ({
            ...prevWBox,
            blocks: prevWBox.blocks.filter((w) => w.id !== nodeId),
          }));
          boardLevelIds = getBoardLevelIds(newBlocks);
          newBlocks = newBlocks.map((item) =>
            item.id === nodeId
              ? {
                  ...item,
                  layout: {
                    x: node.x ?? item?.layout?.x ?? 0,
                    y: node.y ?? item?.layout?.y ?? 0,
                    w: node.w ?? item?.layout?.w ?? 1,
                    h: node.h ?? item?.layout?.h ?? 1,
                  },
                }
              : item,
          );
        });

        if ($.toKey(newBlocks) !== $.toKey(currentBlocks)) {
          dispatch(onUpdateBlocks(newBlocks));
        }
      } finally {
        dispatch(onCancelHover({}));
        // 下一帧重置标志，允许外部位置变更同步
        requestAnimationFrame(() => {
          skipPositionSync.current = false;
        });
      }
    };

    grid.on("dragstop", syncToRedux);
    grid.on("resizestop", syncToRedux);

    // 拖拽开始
    grid.on("dragstart", (_event: Event, el: HTMLElement) => {
      if (gridstackDrag.isForeignGridDrag(grid, el)) {
        return;
      }
      const node = (el as any).gridstackNode as GridStackNode | undefined;
      const w = blocksRef.current.find((item) => item.id === node?.id);
      draggingOutIdRef.current = node?.id || null;
      dispatch(onHoverBlock(w));
    });

    // 从侧边栏拖入
    grid.on(
      "dropped",
      async (
        _event: Event,
        _prevNode: GridStackNode,
        newNode: GridStackNode,
      ) => {
        if (!boardId) return;

        // 从gridstackNode的自定义属性读取组件信息
        let blockType = (newNode as any).blockType;
        const blockSubType = (newNode as any).blockSubType;
        const blockName = (newNode as any).blockName;
        const sourceType = (newNode as any).sourceType;
        const sourceBoardId = (newNode as any).sourceBoardId;

        const currentBlocks = blocksRef.current;
        const existingBlock = currentBlocks.find((w) => w.id === newNode?.id);
        blockType = blockType || existingBlock?.type;

        if (!blockType) return;

        // 在移除插入元素前，先采集画布上所有节点位置（含被挤动的同级卡片）- AgentCode
        const droppedNodes = existingBlock
          ? (grid.save(false) as GridStackNode[])
          : [];

        // 从嵌套栅格（如分组内容区）拖入时，避免 removeWidget 触发的 removed 误删组件
        if (existingBlock?.id) {
          gridRemovedIdsRef.current.add(existingBlock.id);
        }
        gridstackDrag.forceRemoveWidgetEl(grid, (newNode as any).el);

        dispatch(onShowAdd(false));

        if (existingBlock) {
          const updatedBlocks = block.transferBox(
            currentBlocks,
            existingBlock.id,
            (prevWBox) => ({
              ...prevWBox,
              blocks: prevWBox.blocks.filter((w) => w.id !== existingBlock.id),
            }),
          );
          const finalBlocks = updatedBlocks.map((item) => {
            const node = droppedNodes.find((n) => n.id === item.id);
            if (!node) {
              return item;
            }
            const isGroup = block.isGroupBlock(item);
            return {
              ...item,
              layout: {
                x: isGroup ? 0 : (node.x ?? item?.layout?.x ?? 0),
                y: node.y ?? item?.layout?.y ?? 0,
                w: isGroup
                  ? boardUtils.getBlockW(BlockType.group)
                  : (node.w ?? item?.layout?.w ?? 1),
                h: node.h ?? item?.layout?.h ?? 1,
              },
            };
          });
          dispatch(onUpdateBlocks(finalBlocks));
          dispatch(onCancelHover({}));
          return;
        }

        // 从文件拖入
        if (sourceType === "file" && sourceBoardId) {
          const sourceBoard =
            boardsRef.current.find((item) => item.id === sourceBoardId) ||
            (
              await $.post<Blocksboard.Details>("app/board/fetchBoard", {
                id: sourceBoardId,
              })
            ).data;
          const sourceBlocks = sourceBoard?.blocks || [];
          if (!sourceBlocks.length) {
            dispatch(onCancelHover({}));
            return;
          }
          const sourceBoardBlocks = block.filterBoardBlocks(sourceBlocks);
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
          dispatch(onUpdateBlocks(currentBlocks.concat(droppedBlocks)));
          dispatch(onCancelHover({}));
          return;
        }

        if (blockType === BlockType.functionRender) {
          dispatch(
            onQuickAddDroppedBlock({
              layout: {
                i: newNode.id || "new",
                x: newNode.x || 0,
                y: newNode.y || 0,
                w: newNode.w || 1,
                h: newNode.h || 1,
              },
              type: blockType,
              boardId,
              subType: blockSubType,
              name: blockName,
            }),
          );
        } else {
          dispatch(
            onNewBlock({
              layout: {
                i: newNode.id || "new",
                x: newNode.x || 0,
                y: newNode.y || 0,
                w: newNode.w || 1,
                h: newNode.h || 1,
              },
              type: blockType,
              boardId: boardId,
              subType: blockSubType,
              name: blockName,
            }),
          );
          const { startTime, endTime, relativeTime } = timeContextRef.current;
          dispatch(onUpdateConfigTime({ startTime, endTime, relativeTime }));
        }
        dispatch(onCancelHover({}));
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

      const skipRemovalUpdate = removedIds.some((id) =>
        gridRemovedIdsRef.current.has(id),
      );

      gridRemovedIdsRef.current = new Set([
        ...gridRemovedIdsRef.current,
        ...removedIds,
      ]);

      const isCrossGridDrag = removedIds.some(
        (id) => id === draggingOutIdRef.current,
      );
      if (isCrossGridDrag || skipRemovalUpdate) {
        draggingOutIdRef.current = null;
        return;
      }

      const currentBlocks = blocksRef.current;
      const newBlocks = currentBlocks.filter((w) => !removedIds.includes(w.id));
      if (newBlocks.length !== currentBlocks.length) {
        skipPositionSync.current = true;
        dispatch(onUpdateBlocks(newBlocks));
        requestAnimationFrame(() => {
          skipPositionSync.current = false;
        });
      }
    });

    return () => {
      restoreGridDom();
      gridRef.current?.destroy(false);
      gridRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  useEffect(() => {
    const grid = gridRef.current;
    if (grid) {
      grid.updateOptions({
        minRow: Math.ceil(panelHeight / ROW_HEIGHT) - 1,
        animate: true,
      });
    }
  }, [panelHeight]);

  // 预览模式下锁定栅格：禁止拖动、缩放和拖入
  useEffect(() => {
    gridRef.current?.setStatic(previewMode);
  }, [previewMode, boardId]);

  // 当 block 增删时：注册新元素 / 移除旧元素
  const prevBlockIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const currentIds = new Set(boardBlocks.map((w) => w.id));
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
    boardBlocks.forEach((w) => {
      if (!prevIds.has(w.id)) {
        const el = containerRef.current?.querySelector<HTMLElement>(
          `[data-block-id="${w.id}"]`,
        );
        if (el) {
          const savedTransition = el.style.transition;
          el.style.transition = "none";
          grid.makeWidget(el);
          if (block.isGroupBlock(w)) {
            grid.update(el, {
              noMove: false,
              noResize: !boardUtils.isResizableBlock(w.type),
              w: boardUtils.getBlockW(BlockType.group),
              h: w.layout?.h ?? boardUtils.getBlockMinH(BlockType.group),
              minW: boardUtils.getBlockMinW(BlockType.group),
              maxW: boardUtils.getBlockMaxW(BlockType.group),
              minH: boardUtils.getGroupGridMinH(w),
              maxH: boardUtils.getBlockMaxH(BlockType.group),
            });
          }
          void el.offsetHeight;
          el.style.transition = savedTransition;
        }
      }
    });

    prevBlockIdsRef.current = currentIds;
  }, [boardBlocks]);

  // 切换图表类型会 remount BlockFrame/FrameTitle（拖动手柄 DOM 被替换），
  // GridStack 仍绑在旧节点上导致无法拖动；仅在类型变化时强制重建。
  // 注意：不要依赖 boardBlocks——每次拖拽同步位置都会变，强制销毁 DD 易与
  // GridStack 全局 mouseHandled 锁竞态，表现为全部卡片突然无法拖动。
  const blocksTypeKey = useMemo(() => {
    return boardBlocks.map((w) => `${w.id}:${w.type}`).join("|");
  }, [boardBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    boardBlocks.forEach((w) => {
      const el = grid
        .getGridItems()
        .find((item) => (item as any).gridstackNode?.id === w.id);
      if (el) {
        grid.prepareDragDrop(el, true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksTypeKey]);

  const blocksGridLockKey = useMemo(() => {
    return boardBlocks
      .map((w) => {
        if (w.type !== BlockType.group) {
          return `${w.id}:0`;
        }
        return `${w.id}:${w.options?.group?.expand ? 1 : 0}`;
      })
      .join("|");
  }, [boardBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    boardBlocks.forEach((w) => {
      const el = grid
        .getGridItems()
        .find((item) => (item as any).gridstackNode?.id === w.id);
      if (!el) return;
      if (block.isGroupBlock(w)) {
        grid.update(el, {
          noMove: false,
          noResize: !boardUtils.isResizableBlock(w.type),
          minH: boardUtils.getGroupGridMinH(w),
        });
        return;
      }
      grid.update(el, {
        noMove: false,
        noResize: !boardUtils.isResizableBlock(w.type),
      });
    });
  }, [blocksGridLockKey, boardBlocks]);

  // 当位置从外部变更时（非拖拽/缩放），同步到 GridStack
  const blocksPosKey = useMemo(() => {
    return boardBlocks
      .map(
        (w) =>
          `${w.id}:${w?.layout?.x},${w?.layout?.y},${w?.layout?.w},${w?.layout?.h}`,
      )
      .join("|");
  }, [boardBlocks]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || skipPositionSync.current) return;

    const syncBlocks = block.sortBlocksForGridSync(
      boardBlocks,
      prevBoardBlocksRef.current,
    );
    prevBoardBlocksRef.current = boardBlocks;

    grid.batchUpdate(true);
    syncBlocks.forEach((w) => {
      const el = grid
        .getGridItems()
        .find((el) => (el as any).gridstackNode?.id === w.id);
      if (el) {
        const node = (el as any).gridstackNode as GridStackNode;
        const pos = w.layout || {};
        const nextW = block.isGroupBlock(w)
          ? boardUtils.getBlockW(BlockType.group)
          : (pos.w ?? 1);
        const nextH = block.isGroupBlock(w)
          ? (pos.h ?? boardUtils.getBlockMinH(BlockType.group))
          : (pos.h ?? 1);
        if (
          node.x !== pos.x ||
          node.y !== pos.y ||
          node.w !== nextW ||
          node.h !== nextH
        ) {
          grid.update(el, {
            x: pos.x ?? 0,
            y: pos.y ?? 0,
            w: nextW,
            h: nextH,
          });
        }
      }
    });
    grid.batchUpdate(false);
  }, [blocksPosKey, boardBlocks]);

  // 路由参数 - 支持从搜索结果点击后滚动到指定组件并高亮
  const routeParams = useAppSelector((state) =>
    boardId ? state.router.routeParams[boardId] : undefined,
  );
  const targetBlockId = routeParams?.blockId as string | undefined;
  const routeNonce = routeParams?.nonce as number | undefined;

  useEffect(() => {
    if (!boardId || !targetBlockId) return;
    let attempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let clearTimer: ReturnType<typeof setTimeout> | undefined;

    const tryScroll = () => {
      const container: HTMLElement | null =
        wrapRef.current || document.getElementById(wrapId);
      const el = container?.querySelector<HTMLElement>(
        `[data-block-id="${targetBlockId}"]`,
      );
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add(styles.highlighted);
        clearTimer = setTimeout(() => {
          el.classList.remove(styles.highlighted);
        }, 2400);
        dispatch(clearRouteParams(boardId));
      } else if (attempts < 30) {
        attempts++;
        retryTimer = setTimeout(tryScroll, 100);
      } else {
        dispatch(clearRouteParams(boardId));
      }
    };
    tryScroll();

    return () => {
      if (retryTimer) clearTimeout(retryTimer);
      if (clearTimer) clearTimeout(clearTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId, targetBlockId, routeNonce]);

  useEventListener("keydown", (event) => {
    if (event.ctrlKey && event.key === "s") {
      event.preventDefault();
      handleSaveBoard();
    }
  });

  const pointToCell = useCallback((clientX: number, clientY: number, blockW: number) => {
    const el = containerRef.current;
    if (!el) {
      return { x: 0, y: 0 };
    }
    const bounds = el.getBoundingClientRect();
    const localX = clientX - bounds.left + el.scrollLeft;
    const localY = clientY - bounds.top + el.scrollTop;
    const colWidth = Math.max(el.clientWidth / COLS_SPLIT, 1);
    const rowStride = ROW_HEIGHT + LAYOUT_MARGIN[0];
    let x = Math.floor(localX / colWidth);
    let y = Math.floor(localY / Math.max(rowStride, 1));
    x = Math.max(0, Math.min(COLS_SPLIT - blockW, x));
    y = Math.max(0, y);
    return { x, y };
  }, []);

  const importImages = useCallback(
    async (files: File[], clientX: number, clientY: number) => {
      if (!boardId || previewModeRef.current || importingRef.current) {
        return;
      }
      if (!files.length) {
        message.warning(i18n.text("block.pic.drop.notImage"));
        return;
      }
      importingRef.current = true;
      const messageKey = `pic-drop-${boardId}`;
      message.loading({
        content: i18n.text("block.pic.drop.creating"),
        key: messageKey,
        duration: 0,
      });
      const blockW = boardUtils.getBlockW(BlockType.pic);
      const blockH = boardUtils.getBlockH(BlockType.pic);
      const start = pointToCell(clientX, clientY, blockW);
      let x = start.x;
      let y = start.y;
      let acc = blocksRef.current.slice();
      let created = 0;
      const dirtyBefore = wasBoardDirty(store.getState(), boardId);
      try {
        for (const file of files) {
          const uploaded = await uploadImageFile(file);
          if (x + blockW > COLS_SPLIT) {
            x = 0;
            y += blockH;
          }
          const draft = buildImageBlock({
            boardId,
            x,
            y,
            fileName: file.name,
            cacheKey: uploaded.cacheKey,
            ext: uploaded.ext,
          });
          const pluginApi = getPluginBoardApi(boardId);
          let saved: Block.Item;
          if (pluginApi?.createCard) {
            saved = (await pluginApi.createCard(draft)) as Block.Item;
          } else {
            const resp = await $.post<Block.Item>("app/block/addBlock", draft);
            if (!resp.isOk || !resp.data) {
              throw new Error(resp.message || "add block failed");
            }
            saved = resp.data;
          }
          if (!saved?.id) {
            throw new Error("add block failed");
          }
          const savedPic = saved.options?.pic;
          saved = {
            ...draft,
            ...saved,
            boardId,
            layout: saved.layout?.w ? saved.layout : draft.layout,
            options: {
              ...draft.options,
              ...saved.options,
              pic: savedPic?.cacheKey ? savedPic : draft.options.pic,
            },
          };
          acc = acc.concat(saved);
          dispatch(onUpdateBlocks(acc));
          created += 1;
          x += blockW;
        }
        if (!dirtyBefore) {
          dispatch(onAcceptBoardSnapshot(boardId));
        }
        message.success({
          content: i18n.text("block.pic.drop.success", { count: created }),
          key: messageKey,
        });
      } catch (error) {
        console.error(error);
        if (created > 0 && !dirtyBefore) {
          dispatch(onAcceptBoardSnapshot(boardId));
        }
        message.error({
          content: i18n.text("block.pic.drop.failed"),
          key: messageKey,
        });
      } finally {
        importingRef.current = false;
      }
    },
    [boardId, dispatch, i18n, pointToCell],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const onDragOver = (event: DragEvent) => {
      if (previewModeRef.current || !hasFileDrag(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      setFileDragOver(true);
    };
    const onDragLeave = (event: DragEvent) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !el.contains(next)) {
        setFileDragOver(false);
      }
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFileDrag(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setFileDragOver(false);
      if (previewModeRef.current || !boardId) {
        return;
      }
      const files = collectImageFiles(event.dataTransfer);
      if (!files.length) {
        message.warning(i18n.text("block.pic.drop.notImage"));
        return;
      }
      void importImages(files, event.clientX, event.clientY);
    };
    el.addEventListener("dragover", onDragOver, true);
    el.addEventListener("dragleave", onDragLeave);
    el.addEventListener("drop", onDrop, true);
    return () => {
      el.removeEventListener("dragover", onDragOver, true);
      el.removeEventListener("dragleave", onDragLeave);
      el.removeEventListener("drop", onDrop, true);
    };
  }, [boardId, i18n, importImages]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (!boardId || previewModeRef.current || !boardHoverRef.current) {
        return;
      }
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      ) {
        return;
      }
      const files = collectImageFiles(event.clipboardData);
      if (!files.length) {
        return;
      }
      event.preventDefault();
      const point = lastPointRef.current;
      void importImages(files, point.x, point.y);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [boardId, importImages]);

  // 双击空白区域唤起快捷输入（双击卡片仍走外层「看板编辑」）
  const handleGridDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (!boardId || previewMode) return;
    e.stopPropagation();
    dispatch(
      onOpenQuickInput({
        boardId,
        position: { x: e.clientX, y: e.clientY },
      }),
    );
  };

  const handleBoardContextMenu = (event: React.MouseEvent) => {
    if (previewMode || !boardId) return;
    const raw = event.target;
    const element =
      raw instanceof Element
        ? raw
        : raw instanceof Node
          ? raw.parentElement
          : null;
    if (element?.closest(".grid-stack-item")) return;
    event.preventDefault();
    const seq = ++pasteSeqRef.current;
    const cell = pointToCell(
      event.clientX,
      event.clientY,
      boardUtils.getBlockW(BlockType.pic),
    );
    setPasteMenu({
      seq,
      x: event.clientX,
      y: event.clientY,
      cellX: cell.x,
      cellY: cell.y,
    });
  };

  return (
    <>
      <QuickInput boardId={boardId} />
      <div
        id={wrapId}
        style={{
          position: "relative",
          overflowX: "hidden",
          overflowY: "hidden",
          padding: "2px",
          minHeight: panelHeight,
        }}
        ref={wrapRef}
        onMouseEnter={(event) => {
          boardHoverRef.current = true;
          lastPointRef.current = { x: event.clientX, y: event.clientY };
        }}
        onMouseMove={(event) => {
          boardHoverRef.current = true;
          lastPointRef.current = { x: event.clientX, y: event.clientY };
        }}
        onMouseLeave={() => {
          boardHoverRef.current = false;
        }}
        onContextMenu={handleBoardContextMenu}
      >
        {fileDragOver ? (
          <div className={styles.fileDropMask}>
            {i18n.text("block.pic.drop.hint")}
          </div>
        ) : null}
        <LinklinesMask
          blocks={blocks}
          containerWidth={wrapWidth}
          inEdit={!previewMode}
          wrapId={wrapId}
          boardId={boardId}
          dragging={!!draggingBlockId}
        />
        <div
          ref={containerRef}
          className={classNames("grid-stack", styles.board)}
          onDoubleClick={handleGridDoubleClick}
        >
          {boardBlocks.map((item) => {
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
                gs-w={
                  isGroup ? boardUtils.getBlockW(BlockType.group) : (pos.w ?? 1)
                }
                gs-h={
                  isGroup
                    ? (pos.h ?? boardUtils.getBlockMinH(BlockType.group))
                    : (pos.h ?? 1)
                }
                gs-min-w={
                  isGroup ? boardUtils.getBlockMinW(BlockType.group) : undefined
                }
                gs-max-w={
                  isGroup ? boardUtils.getBlockMaxW(BlockType.group) : undefined
                }
                gs-min-h={
                  isGroup ? boardUtils.getGroupGridMinH(item) : undefined
                }
                gs-max-h={
                  isGroup ? boardUtils.getBlockMaxH(BlockType.group) : undefined
                }
                gs-no-resize={
                  !boardUtils.isResizableBlock(item.type) || undefined
                }
              >
                <div className="grid-stack-item-content">
                  <BlockRightMenu
                    blockId={item.id}
                    blockName={item.title}
                    blockType={item.type}
                    boardId={boardId}
                  >
                    <div style={{ width: "100%", height: "100%" }}>
                      <FBlock
                        item={item}
                        boardId={boardId}
                        wrapId={wrapId}
                        allLinklines={allLinklines}
                        rowHeight={ROW_HEIGHT}
                        readonly={previewMode}
                      />
                    </div>
                  </BlockRightMenu>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {pasteMenu && boardId ? (
        <FileRightMenu
          key={pasteMenu.seq}
          boardId={boardId}
          boardName=""
          variant="paste"
          anchor={{ x: pasteMenu.cellX, y: pasteMenu.cellY }}
          point={{ x: pasteMenu.x, y: pasteMenu.y }}
          onClose={() => {
            setPasteMenu((current) =>
              current?.seq === pasteMenu.seq ? null : current,
            );
          }}
        />
      ) : null}
    </>
  );
};

const BlocksBoard = (props: BlocksBoardProps) => {
  const { panel } = props;
  const tabId = panel.activeTabId;
  const dispatch = useAppDispatch();
  const storedPreviewMode = useAppSelector(
    (state) => state.settings.previewMode,
  );
  const previewMode = !!props.forcePreview || storedPreviewMode;

  return (
    <div
      className={styles.container}
      data-file-page={panel.id}
      onDoubleClick={() => {
        if (previewMode) return;
        dispatch(onEditBoard(tabId));
      }}
    >
      <AutoSizer disableWidth={true}>
        {({ height }) => <_BlocksBoard {...props} panelHeight={height} />}
      </AutoSizer>
    </div>
  );
};

export default BlocksBoard;

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import styles from "./PluginBlockBox.less";
import classnames from "classnames";
import { BlockContext, BlockContextType } from "contexts";
import { useI18n } from "hooks";
import BlocksBox from "../../blocks/BlocksBox/BlocksBox";
import BlockConfig from "../../frame/BlockConfig/BlockConfig";
import { block as blockUtils, board as boardUtils } from "utils";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onSetAddBlockContext, onShowAdd } from "reducers/block/blockEditSlice";
import {
  onAcceptBoardSnapshot,
  onUpsertBoard,
} from "reducers/board/boardSlice";
import Draggable from "react-draggable";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { PluginBlockBoxBoardApi } from "@/pluginSdk/types";
import { registerPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";

const COLS_SPLIT = 24;
const ROW_HEIGHT = 8;
const DEFAULT_BOARD_TYPE = "dashboard";

const buildVirtualBoard = (
  boardId: string,
  blocks: Block.Item[],
  meta?: {
    name?: string;
    type?: string;
  },
  prev?: Partial<Blocksboard.Details>,
): Blocksboard.Details => {
  const now = new Date().toISOString();
  return {
    id: boardId,
    parentId: prev?.parentId,
    name: String(meta?.name || prev?.name || boardId),
    type: (meta?.type || prev?.type || DEFAULT_BOARD_TYPE) as Blocksboard.Type,
    version: prev?.version || "0.01",
    createTime: prev?.createTime || now,
    lastUpdatedTime: now,
    rowHeight: prev?.rowHeight || ROW_HEIGHT,
    clos: prev?.clos || COLS_SPLIT,
    blocks,
  };
};

const getBoardSnapshot = (payload: {
  name?: string;
  type?: string;
  blocks?: Block.Item[];
}) => {
  return JSON.stringify({
    name: payload.name || "",
    type: payload.type || DEFAULT_BOARD_TYPE,
    blocks: payload.blocks || [],
  });
};

interface PluginBlockBoxProps {
  /** Blocks to render */
  blocks?: Blocksboard.BlockItem[];
  /** Virtual board ID for block context */
  boardId?: string;
  /** Minimum height of the container */
  minHeight?: number;
  /** Class name for the container */
  className?: string;
  /** Plugin ID */
  pluginId?: string;
  /** Optional plugin-side board loader/saver */
  boardApi?: PluginBlockBoxBoardApi<Block.Item>;
}

const PluginBlockBox: React.FC<PluginBlockBoxProps> = (props) => {
  const {
    blocks = [],
    boardId = "plugin",
    minHeight = 200,
    className,
    pluginId,
    boardApi,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [hydrated, setHydrated] = useState(false);
  const board = useAppSelector((state) =>
    state.board.boards.find((item) => item.id === boardId),
  );
  const lastPersistedRef = useRef("");
  const initialBlocksRef = useRef<Block.Item[]>([]);

  const isDev = useAppSelector((state) => {
    // console.log("[PluginBlockBox] pluginId:", pluginId);
    // console.log("[PluginBlockBox] bespokePlugin state:", state.bespokePlugin);

    // 如果没有传入 pluginId，但确实有开发模式的插件（或者为了通用兜底），我们看看当前是否只有一个开发插件
    if (!pluginId) {
      const activeDevPlugins = state.bespokePlugin.plugins.filter(
        (p) => p.devMode || p.dev,
      );
      if (activeDevPlugins.length > 0) return true;
      return false;
    }

    const plugin = state.bespokePlugin.plugins.find((p) => p.id === pluginId);
    return !!(plugin?.devMode || plugin?.dev);
  });

  const wrapId = useMemo(() => {
    return `pluginWBox_${boardId}`;
  }, [boardId]);

  const syncBoard = useCallback(
    (
      nextBlocks: Block.Item[],
      meta?: {
        name?: string;
        type?: string;
      },
      markPersisted = false,
    ) => {
      // Create a stable board representation so we don't dispatch unless something actually changed
      const currentBoard =
        board || buildVirtualBoard(boardId, initialBlocksRef.current);
      const nextBoard = buildVirtualBoard(
        boardId,
        nextBlocks,
        meta,
        currentBoard,
      );

      const isSameSnapshot =
        getBoardSnapshot(nextBoard) === getBoardSnapshot(currentBoard);
      if (!isSameSnapshot) {
        dispatch(onUpsertBoard(nextBoard));
      }

      if (markPersisted) {
        lastPersistedRef.current = getBoardSnapshot(nextBoard);
      }
    },
    [board, boardId, dispatch],
  );

  useEffect(() => {
    if (!boardApi) {
      return;
    }
    return registerPluginBoardApi(boardId, boardApi);
  }, [boardApi, boardId]);

  const loadBoardTimerRef = useRef<number>();

  const blocksSnapshot = useMemo(() => JSON.stringify(blocks), [blocks]);

  useEffect(() => {
    let cancelled = false;
    const loadBoard = async () => {
      if (boardApi?.loadBoard) {
        try {
          const loaded = await boardApi.loadBoard();
          if (cancelled) return;
          const loadedBlocks = Array.isArray(loaded?.blocks)
            ? (loaded?.blocks as Block.Item[])
            : [];
          initialBlocksRef.current = loadedBlocks;
          syncBoard(
            loadedBlocks,
            {
              name: loaded?.name,
              type: loaded?.type,
            },
            true,
          );
        } catch (error) {
          if (!cancelled) {
            console.error("[PluginBlockBox] load board failed", error);
            const w = JSON.parse(blocksSnapshot);
            initialBlocksRef.current = w;
            syncBoard(w, undefined, true);
          }
        } finally {
          if (!cancelled) {
            setHydrated(true);
          }
        }
        return;
      }
      const w = JSON.parse(blocksSnapshot);
      initialBlocksRef.current = w;
      syncBoard(w, undefined, true);
      if (!cancelled) {
        setHydrated(true);
      }
    };

    // Use a small debounce/delay to avoid double-firing immediately on mount or rapid remounts
    if (loadBoardTimerRef.current) {
      window.clearTimeout(loadBoardTimerRef.current);
    }
    loadBoardTimerRef.current = window.setTimeout(() => {
      void loadBoard();
    }, 50);

    return () => {
      cancelled = true;
      if (loadBoardTimerRef.current) {
        window.clearTimeout(loadBoardTimerRef.current);
      }
    };
  }, [boardApi, syncBoard, blocksSnapshot]);

  const effectiveBoard =
    board || buildVirtualBoard(boardId, initialBlocksRef.current);
  const boardBlocks = useMemo(() => {
    return blockUtils.filterBoardBlocks(effectiveBoard.blocks || []);
  }, [effectiveBoard]);

  const box = useMemo<BlockOptions.ItemsBox>(() => {
    return {
      id: wrapId,
      blocks: boardBlocks.map((item) => ({ id: item.id })),
    };
  }, [boardBlocks, wrapId]);

  const blockContextValue = useMemo<BlockContextType>(() => {
    return {
      inConfig: false,
      readonly: !isDev,
      item: undefined,
      allLinklines: [] as Block.LinkLine[],
      wrapId,
      rowHeight: ROW_HEIGHT,
      draggableField: "pluginNoDrag",
      boardId,
    };
  }, [boardId, wrapId, isDev]);

  const handleAddClick = () => {
    dispatch(
      onSetAddBlockContext({
        boardId,
        tabId: "",
      }),
    );
    dispatch(onShowAdd(true));
  };

  const handleUpdateBox = useCallback(
    (newBox: BlockOptions.ItemsBox) => {
      const currentBoard =
        board || buildVirtualBoard(boardId, initialBlocksRef.current);
      const currentBlocks = Array.isArray(currentBoard.blocks)
        ? currentBoard.blocks
        : [];
      const rootBlocks = blockUtils.filterBoardBlocks(currentBlocks);
      const rootBlockMap = new Map(rootBlocks.map((item) => [item.id, item]));
      const orderedRootBlocks = newBox.blocks
        .map((item) => rootBlockMap.get(item.id))
        .filter((item): item is Block.Item => !!item);
      const orderedRootIds = new Set(orderedRootBlocks.map((item) => item.id));
      const remainingRootBlocks = rootBlocks.filter(
        (item) => !orderedRootIds.has(item.id),
      );
      const rootBlockIds = new Set(rootBlocks.map((item) => item.id));
      const nestedBlocks = currentBlocks.filter(
        (item) => !rootBlockIds.has(item.id),
      );
      syncBoard(orderedRootBlocks.concat(remainingRootBlocks, nestedBlocks), {
        name: currentBoard.name,
        type: currentBoard.type,
      });
    },
    [board, boardId, syncBoard],
  );

  const persistSnapshot = useMemo(() => {
    return getBoardSnapshot({
      name: effectiveBoard.name,
      type: effectiveBoard.type,
      blocks: effectiveBoard.blocks,
    });
  }, [effectiveBoard]);

  useEffect(() => {
    if (!hydrated) return;
    if (persistSnapshot === lastPersistedRef.current) return;
    const timer = window.setTimeout(async () => {
      try {
        if (boardApi?.saveBoard) {
          await boardApi.saveBoard({
            name: effectiveBoard.name,
            type: effectiveBoard.type,
            blocks: effectiveBoard.blocks || [],
          });
        } else {
          const resp = await $.post("app/board/editBoard", {
            id: boardId,
            name: effectiveBoard.name,
            type: effectiveBoard.type || DEFAULT_BOARD_TYPE,
            blocks: effectiveBoard.blocks || [],
          });
          if (!resp.isOk) {
            throw new Error(resp.message || "save plugin board failed");
          }
        }
        lastPersistedRef.current = persistSnapshot;
        dispatch(
          onAcceptBoardSnapshot({
            boardId,
            contentKey: boardUtils.getBoardContentKey({
              id: boardId,
              name: effectiveBoard.name,
              type: effectiveBoard.type,
              blocks: effectiveBoard.blocks || [],
            }),
          }),
        );
      } catch (error) {
        console.error("[PluginBlockBox] persist board failed", error);
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [boardApi, boardId, dispatch, effectiveBoard, hydrated, persistSnapshot]);

  const renderAddButton = () => {
    if (!isDev) return null;
    return (
      <Draggable bounds="parent">
        <div
          style={{
            position: "absolute",
            right: 24,
            bottom: 24,
            zIndex: 1000,
            cursor: "move",
          }}
        >
          <Button
            type="primary"
            shape="circle"
            icon={<PlusOutlined />}
            size="large"
            onClick={handleAddClick}
            style={{
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              width: 48,
              height: 48,
            }}
          />
        </div>
      </Draggable>
    );
  };

  if (hydrated && (!boardBlocks || boardBlocks.length === 0) && !isDev) {
    return (
      <div
        className={classnames(styles.empty, className)}
        style={{ minHeight }}
      >
        {i18n.text("common.plugin.noContent") || "请添加组件"}
      </div>
    );
  }

  return (
    <div
      className={classnames(styles.container, className)}
      style={{ minHeight, position: "relative" }}
    >
      {renderAddButton()}
      {isDev && <BlockConfig />}
      <BlockContext.Provider value={blockContextValue}>
        <BlocksBox
          cols={COLS_SPLIT}
          boardId={boardId}
          blockId={`plugin_block_box_${boardId}`}
          readonly={!isDev}
          box={box}
          onUpdateBox={handleUpdateBox}
        />
      </BlockContext.Provider>
    </div>
  );
};

export default PluginBlockBox;

/*
 * @Author: lazychun
 * @Date: 2026-09-14 23:42:11
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 23:43:49
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { assign, get, head, isEmpty } from "lodash";
import { RootState } from "reducers/store";
import { board as boardUtils, block } from "utils";

// 加载文件数据
export const onFetchBoard = createAsyncThunk(
  "board/fetch",
  async (params: { id: string }, thunkAPI) => {
    const { board, workFrame } = thunkAPI.getState() as RootState;
    const id = params.id;
    const resp = await $.post<Blocksboard.Details>("app/board/fetchBoard", {
      id,
    });
    const usedBoardIds = boardUtils.getUsedBoardIds(
      workFrame.splitPanels,
      workFrame.activePanelId,
    );
    if (resp.isOk) {
      return { board: resp.data, usedBoardIds };
    } else {
      console.log("error", resp.message);

      return {
        board: board.boards.find((b) => b.id === params.id),
        usedBoardIds,
      };
    }
  },
);

// 保存board
export const onSaveBoard = createAsyncThunk(
  "board/saveLoard",
  async (params: { id: string }, thunkAPI) => {
    const { board } = thunkAPI.getState() as RootState;
    const boards = board.boards;
    const saveBoard = boards.find((b) => b.id === params.id);
    if (saveBoard) {
      const resp = await $.post<Blocksboard.Details>(
        "app/board/editBoard",
        boardUtils.getEditParams(saveBoard),
      );
      if (resp.isOk) {
        return resp.data;
      }
      return thunkAPI.rejectWithValue(resp.message || "save board failed");
    }
    return thunkAPI.rejectWithValue("board not found");
  },
);

const boardContentKey = (board?: {
  id?: string;
  name?: string;
  type?: string;
  blocks?: Block.Item[];
}) => {
  if (!board) return "";
  return boardUtils.getBoardContentKey(board);
};

const removeDirtyBoard = (state: BoardState.Value, boardId: string) => {
  state.dirtyBoardIds = state.dirtyBoardIds.filter((id) => id !== boardId);
};

const addDirtyBoard = (state: BoardState.Value, boardId: string) => {
  if (!state.dirtyBoardIds.includes(boardId)) {
    state.dirtyBoardIds.push(boardId);
  }
};

// 把当前内存中的文件内容记为已保存
const captureBoardSnapshot = (state: BoardState.Value, boardId?: string) => {
  if (!boardId) return;
  const board = state.boards.find((item) => item.id === boardId);
  if (!board) return;
  state.savedBoardSnapshots[boardId] = boardContentKey(board);
  removeDirtyBoard(state, boardId);
};

// 对比当前内容与已保存指纹，更新未保存标记
const refreshBoardDirty = (state: BoardState.Value, boardId?: string) => {
  if (!boardId) return;
  const board = state.boards.find((item) => item.id === boardId);
  if (!board) return;
  const saved = state.savedBoardSnapshots[boardId];
  const current = boardContentKey(board);
  if (saved === undefined) {
    addDirtyBoard(state, boardId);
    return;
  }
  if (current === saved) {
    removeDirtyBoard(state, boardId);
    return;
  }
  addDirtyBoard(state, boardId);
};

export const wasBoardDirty = (state: RootState, boardId?: string) => {
  if (!boardId) return false;
  return state.board.dirtyBoardIds.includes(boardId);
};

const pruneBoardSnapshots = (state: BoardState.Value) => {
  const ids = new Set(state.boards.map((item) => item.id));
  Object.keys(state.savedBoardSnapshots).forEach((id) => {
    if (!ids.has(id)) {
      delete state.savedBoardSnapshots[id];
    }
  });
  state.dirtyBoardIds = state.dirtyBoardIds.filter((id) => ids.has(id));
};

// 加载所有显示的board的数据 进入文件时加载
export const onLoadActiveBoards = createAsyncThunk(
  "/board/fetchActiveBoards",
  async (_, thunkAPI) => {
    const { board, workFrame } = thunkAPI.getState() as RootState;

    const splitPanels = workFrame.splitPanels;
    const boards = board.boards;
    const activeBoardIds = splitPanels
      .map((panel) => {
        const tabs = panel.tabs;
        const activeTab = tabs.find((t) => t.id === panel.activeTabId);
        return activeTab.boardId;
      })
      .filter((id) => id);
    // 没加载过的boardId
    const unloadedBoardIds = activeBoardIds.filter(
      (aId) => !boards.find((b) => b.id === aId),
    );
    const usedBoardIds = boardUtils.getUsedBoardIds(
      workFrame.splitPanels,
      workFrame.activePanelId,
    );
    if (isEmpty(unloadedBoardIds)) {
      return {
        usedBoardIds,
        boards: [],
      };
    }
    const resp = await $.post<Blocksboard.Details[]>("app/board/fetchBoards", {
      ids: unloadedBoardIds,
    });
    if (resp.isOk) {
      return {
        usedBoardIds,
        boards: resp.data,
      };
    } else {
      return {
        usedBoardIds,
        boards: [],
      };
    }
  },
);

export const boardSlice = createSlice<
  BoardState.Value,
  SliceCaseReducers<BoardState.Value>,
  string,
  SliceSelectors<BoardState.Value>
>({
  name: "board",
  initialState: {
    loadingId: "",
    // 加载的请求boards
    boards: [],
    connectionsMap: {},
    inEditTabs: [],
    savedBoardSnapshots: {},
    dirtyBoardIds: [],
    initLoading: false,
    droppingBlock: undefined,
    refreshLinkLines: undefined,
    draggingBlockId: undefined,
  },
  reducers: {
    // 切换笔记本时清掉上一本的面板缓存
    onClearBoards: (state) => {
      state.boards = [];
      state.connectionsMap = {};
      state.inEditTabs = [];
      state.savedBoardSnapshots = {};
      state.dirtyBoardIds = [];
      state.loadingId = "";
    },
    // 文件已删除，丢掉对应面板缓存和编辑态
    onForgetBoards: (state, action) => {
      const boardIds: string[] = action.payload?.boardIds || [];
      const tabIds: string[] = action.payload?.tabIds || [];
      if (!boardIds.length && !tabIds.length) {
        return;
      }
      const boardIdSet = new Set(boardIds);
      const tabIdSet = new Set(tabIds);
      state.boards = state.boards.filter((item) => !boardIdSet.has(item.id));
      boardIds.forEach((id) => {
        delete state.connectionsMap[id];
        delete state.savedBoardSnapshots[id];
      });
      state.dirtyBoardIds = state.dirtyBoardIds.filter(
        (id) => !boardIdSet.has(id),
      );
      if (tabIds.length) {
        state.inEditTabs = state.inEditTabs.filter((id) => !tabIdSet.has(id));
      }
      if (boardIdSet.has(state.loadingId)) {
        state.loadingId = "";
      }
      if (
        state.draggingBlockId &&
        boardIds.some((id) => state.draggingBlockId?.startsWith(`${id}_`))
      ) {
        state.draggingBlockId = undefined;
      }
    },
    // 更新连线信息
    onUpdateConnections: (state, action) => {
      const {
        boardId,
        connections,
      }: { boardId: string; connections: Blocksboard.BlockConnection[] } =
        action.payload;
      state.connectionsMap = {
        ...state.connectionsMap,
        [boardId]: connections,
      };
    },
    // 更新编辑状态
    onEditBoard: (state, action) => {
      const tabId = action.payload;
      if (state.inEditTabs.includes(tabId)) {
        state.inEditTabs = state.inEditTabs.filter((tId) => tId !== tabId);
      } else {
        state.inEditTabs = [...state.inEditTabs, tabId];
      }
    },
    // 更新单个block
    onUpdateBlock: (state, action) => {
      const block: Block.Item = action.payload;
      const boards = state.boards;
      const boardId = block.boardId;
      const uBoard = boards.find((b) => b.id === boardId);
      if (uBoard) {
        uBoard.blocks = uBoard.blocks.map((item) => {
          if (item.id === block.id) {
            return block;
          }
          return item;
        });
        state.boards = boards;
        refreshBoardDirty(state, boardId);
      }
    },

    // 删除相关组件
    onRemoveBlock: (state, action) => {
      const block: Block.Item = action.payload;
      const boards = state.boards;
      const boardId = block.boardId;
      const uBoard = boards.find((b) => b.id === boardId);
      if (uBoard) {
        uBoard.blocks = uBoard.blocks.filter((item) => item.id !== block.id);
        state.boards = boards;
        refreshBoardDirty(state, boardId);
      }
    },

    // 更新拖拽组件
    onUpdateDroppingBlock: (state, action) => {
      const droppingBlock = action.payload;
      state.droppingBlock = droppingBlock;
    },

    // 更新refreshLinkLines
    onRefreshLinkLines: (state, action) => {
      const boardId = action.payload;
      state.refreshLinkLines = boardId + "_" + Math.random();
    },

    // 拖拽卡片时设置拖拽id
    onHoverBlock: (state, action) => {
      const block: Block.Item = action.payload;
      if (block) {
        const boardId = block.boardId;
        const blockId = block.id;
        state.draggingBlockId = boardId + "_" + blockId;
      }
    },

    // 取消hover组件
    onCancelHover: (state) => {
      state.draggingBlockId = undefined;
    },

    // 批量更新blocks
    onUpdateBlocks: (state, action) => {
      const newBlocks: Block.Item[] = action.payload;
      const firstBlock = head(newBlocks);
      const boardId = firstBlock?.boardId;
      const boards = state.boards;
      const uBoard = boards.find((b) => b.id === boardId);
      if (uBoard) {
        uBoard.blocks = newBlocks;
        state.boards = boards;
        refreshBoardDirty(state, boardId);
      }
    },
    // 新增组件
    onAddBlockToBoard: (state, action) => {
      const newBlock: Block.Item = action.payload;
      const boards = state.boards;
      const boardId = newBlock.boardId;
      const uBoard = boards.find((b) => b.id === boardId);
      if (uBoard) {
        uBoard.blocks = [
          ...block.bindToLayoutBlocks(uBoard.blocks, newBlock.id),
          newBlock,
        ];
        state.boards = boards;
        refreshBoardDirty(state, boardId);
      }
    },
    // 新增或覆盖board
    onUpsertBoard: (state, action) => {
      const newBoard: Blocksboard.Details = action.payload;
      const boards = state.boards;
      const index = boards.findIndex((b) => b.id === newBoard.id);
      const hadSnapshot = state.savedBoardSnapshots[newBoard.id] !== undefined;
      if (index === -1) {
        state.boards = [newBoard, ...boards];
      } else {
        boards[index] = {
          ...boards[index],
          ...newBoard,
        };
        state.boards = boards;
      }
      if (!hadSnapshot) {
        captureBoardSnapshot(state, newBoard.id);
        return;
      }
      refreshBoardDirty(state, newBoard.id);
    },
    // 更新board 完全更新
    onUpdateBoard: (state, action) => {
      const newBoard = action.payload;
      const boards = state.boards;
      state.boards = boards.map((b) => {
        if (b.id === newBoard.id) {
          return newBoard;
        }
        return b;
      });
      refreshBoardDirty(state, newBoard.id);
    },
    // 将当前文件内容视为已保存。传入 contentKey 时，仅在内存内容仍与该指纹一致时清除标记
    onAcceptBoardSnapshot: (state, action) => {
      const payload = action.payload as
        | string
        | { boardId?: string; contentKey?: string };
      const boardId = typeof payload === "string" ? payload : payload?.boardId;
      const contentKey =
        typeof payload === "string" ? undefined : payload?.contentKey;
      if (!boardId) return;
      const board = state.boards.find((item) => item.id === boardId);
      if (!board) return;
      const current = boardContentKey(board);
      if (contentKey && contentKey !== current) {
        refreshBoardDirty(state, boardId);
        return;
      }
      captureBoardSnapshot(state, boardId);
    },
    // 文件重命名已落盘，同步内存中的名称，避免后续保存用旧名称覆盖
    onRenameBoard: (state, action) => {
      const { id, name }: { id: string; name: string } = action.payload;
      const board = state.boards.find((item) => item.id === id);
      if (!board) return;
      board.name = name;
      const saved = state.savedBoardSnapshots[id];
      if (saved !== undefined) {
        try {
          const savedContent = JSON.parse(saved);
          savedContent.name = name;
          state.savedBoardSnapshots[id] = JSON.stringify(savedContent);
        } catch (error) {
          console.error("rename board snapshot failed:", error);
        }
      }
      refreshBoardDirty(state, id);
    },
  },
  extraReducers: (buider) => {
    buider
      .addCase(onFetchBoard.pending, (state, action) => {
        const boardId = get(action, "meta.arg.id");
        state.loadingId = boardId;
      })
      .addCase(onFetchBoard.fulfilled, (state, action) => {
        const boards = state.boards;
        const { board, usedBoardIds } = action.payload;
        if (board) {
          if (!boards.find((b) => b.id === board.id)) {
            boards.unshift(board);
          } else {
            const updateBoard = boards.find((b) => b.id === board.id);
            assign(updateBoard, board);
          }
        }
        // 大于50时,截断
        if (boards.length > 50) {
          const newBoards = boardUtils.chunkBoards(boards, usedBoardIds);
          state.boards = newBoards;
        } else {
          state.boards = boards;
        }
        if (board?.id) {
          captureBoardSnapshot(state, board.id);
        }
        pruneBoardSnapshots(state);
        state.loadingId = "";
      })
      .addCase(onLoadActiveBoards.pending, (state) => {
        state.initLoading = true;
      })
      .addCase(onLoadActiveBoards.fulfilled, (state, action) => {
        const { boards: newBoards, usedBoardIds } = action.payload;
        const boards = state.boards;
        if (!isEmpty(boards)) {
          newBoards.forEach((board) => {
            if (board) {
              if (!boards.find((b) => b.id === board.id)) {
                boards.unshift(board);
              } else {
                const updateBoard = boards.find((b) => b.id === board.id);
                assign(updateBoard, board);
              }
            }
          });
        }
        if (boards.length > 50) {
          const newBoards = boardUtils.chunkBoards(boards, usedBoardIds);
          state.boards = newBoards;
        } else {
          state.boards = boards;
        }
        newBoards.forEach((item) => {
          if (item?.id) {
            captureBoardSnapshot(state, item.id);
          }
        });
        pruneBoardSnapshots(state);
        state.initLoading = false;
      })
      .addCase(onSaveBoard.fulfilled, (state, action) => {
        const newBoard = action.payload;
        if (!newBoard) {
          return;
        }
        const boards = state.boards;
        const saveBoard = boards.find((b) => b.id === newBoard.id);
        assign(saveBoard, newBoard);
        state.boards = boards;
        captureBoardSnapshot(state, newBoard.id);
      });
  },
});

export const {
  onClearBoards,
  onForgetBoards,
  onUpdateBlock,
  onUpdateBoard,
  onUpdateBlocks,
  onUpdateDroppingBlock,
  onAddBlockToBoard,
  onUpsertBoard,
  onRemoveBlock,
  onEditBoard,
  onAcceptBoardSnapshot,
  onRenameBoard,
  onRefreshLinkLines,
  onHoverBlock,
  onCancelHover,
  onUpdateConnections,
} = boardSlice.actions;

export default boardSlice.reducer;

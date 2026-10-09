import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { cloneDeep, get, isEqual, set } from "lodash";
import { time, block } from "utils";
import { RootState } from "reducers/store";
import {
  onAcceptBoardSnapshot,
  onAddBlockToBoard,
  onUpdateBlock,
  wasBoardDirty,
} from "reducers/board/boardSlice";
import { BlockType } from "enums";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";

/**
 * 为功能渲染卡片写入标题与 funcId - AgentCode
 */
const withFunctionRender = (
  newItem: Block.Item,
  subType?: string,
  name?: string,
): Block.Item => {
  const funcId = String(subType || "").trim();
  const title = String(name || newItem.title || "").trim() || newItem.title;
  return {
    ...newItem,
    title,
    showTitle: true,
    options: {
      ...newItem.options,
      functionRender: {
        funcId,
      },
    },
  };
};

export const onQuickAddDroppedBlock = createAsyncThunk(
  "block/quickAddDroppedBlock",
  async (
    params: {
      layout: Block.GridLayout;
      type: string;
      boardId: string;
      subType?: string;
      name?: string;
    },
    thunkAPI,
  ) => {
    const { layout, type, boardId, subType, name } = params;
    const newItem = block.createNewBlock(layout, type, boardId);
    const payloadBlock: Block.Item =
      type === BlockType.functionRender
        ? withFunctionRender(newItem, subType, name)
        : newItem;

    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      boardId,
    );
    const pluginBoardApi = getPluginBoardApi(boardId);
    if (pluginBoardApi?.createCard) {
      try {
        const newBlock = (await pluginBoardApi.createCard(
          payloadBlock,
        )) as Block.Item;
        thunkAPI.dispatch(onAddBlockToBoard(newBlock));
        if (!dirtyBefore) {
          thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
        }
        return newBlock;
      } catch (error) {
        console.error(error);
        return null;
      }
    }

    const resp = await $.post<Block.Item>("app/block/addBlock", {
      ...payloadBlock,
    });
    if (resp.isOk && resp.data) {
      thunkAPI.dispatch(onAddBlockToBoard(resp.data));
      if (!dirtyBefore) {
        thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
      }
      return resp.data;
    }
    return null;
  },
);

// 添加卡片
export const onAddBlock = createAsyncThunk(
  "block/add",
  async (params: { fromSaveButton: boolean }, thunkAPI) => {
    const { blockEdit } = thunkAPI.getState() as RootState;
    const currentBlock = blockEdit.currentBlock;
    if (!currentBlock) {
      return {
        newBlock: currentBlock,
        fromSaveButton: params?.fromSaveButton,
      };
    }
    const boardId = currentBlock.boardId;
    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      boardId,
    );
    const pluginBoardApi = getPluginBoardApi(boardId);
    if (pluginBoardApi?.createCard) {
      try {
        const newBlock = (await pluginBoardApi.createCard(
          currentBlock,
        )) as Block.Item;
        thunkAPI.dispatch(onAddBlockToBoard(newBlock));
        if (!dirtyBefore) {
          thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
        }
        return { newBlock, fromSaveButton: params.fromSaveButton };
      } catch (error) {
        console.error(error);
        return {
          newBlock: currentBlock,
          fromSaveButton: params?.fromSaveButton,
        };
      }
    }
    const resp = await $.post<Block.Item>("app/block/addBlock", {
      ...currentBlock,
    });
    if (resp.isOk) {
      const newBlock = resp.data;
      thunkAPI.dispatch(onAddBlockToBoard(newBlock));
      if (!dirtyBefore) {
        thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
      }
      return { newBlock, fromSaveButton: params.fromSaveButton };
    }
    console.error(resp.message);
    return {
      newBlock: currentBlock,
      fromSaveButton: params?.fromSaveButton,
    };
  },
);

// 编辑卡片
export const onEditBlock = createAsyncThunk(
  "block/edit",
  async (_, thunkAPI) => {
    const { blockEdit } = thunkAPI.getState() as RootState;
    const currentBlock = blockEdit.currentBlock;
    if (!currentBlock) {
      return currentBlock;
    }
    const boardId = currentBlock.boardId;
    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      boardId,
    );
    const pluginBoardApi = getPluginBoardApi(boardId);
    if (pluginBoardApi?.updateCard) {
      try {
        const newBlock = (await pluginBoardApi.updateCard(
          currentBlock,
        )) as Block.Item;
        thunkAPI.dispatch(onUpdateBlock(newBlock));
        if (!dirtyBefore) {
          thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
        }
        return newBlock;
      } catch (error) {
        console.error(error);
        return currentBlock;
      }
    }
    const resp = await $.post<Block.Item>("app/block/editBlock", {
      ...currentBlock,
    });
    if (resp.isOk) {
      const newBlock = resp.data;
      thunkAPI.dispatch(onUpdateBlock(newBlock));
      if (!dirtyBefore) {
        thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
      }
      return newBlock;
    } else {
      console.error(resp.message);
      return currentBlock;
    }
  },
);

export const blockEditSlice = createSlice<
  BlockEditState.Value,
  SliceCaseReducers<BlockEditState.Value>,
  string,
  SliceSelectors<BlockEditState.Value>
>({
  name: "blockEdit",
  initialState: {
    currentBlock: undefined,
    // 展开添加卡片抽屉
    showAddBlock: false,
    // 图表数据查询状态
    dataLoading: false,
    // 添加与保存loading状态
    saveLoading: false,
    addBlockSearchValue: "",
    // 添加组件类型
    addType: "block",
    addBlockContext: undefined,
    // 属性搜索文本
    optionsSearchValue: "",
    startTime: "",
    endTime: "",
    relativeTime: "",
    refreshTime: 0,
    blockRefreshKeys: {},
  },
  reducers: {
    // 添加卡片抽屉状态更新
    onShowAdd: (state, action) => {
      const show = action.payload;
      state.showAddBlock = !!show;
      if (!show) {
        state.addBlockContext = undefined;
      }
    },
    onSetAddBlockContext: (state, action) => {
      state.addBlockContext = action.payload;
    },
    // 更新查询值
    onAddBlockSearch: (state, action) => {
      const searchValue = action.payload;
      state.addBlockSearchValue = searchValue;
    },
    // 切换新增面板类型
    onSwitchAddType: (state, action) => {
      const addType = action.payload;
      state.addType = addType;
    },
    // 更新属性搜索值
    onOptionsSearch: (state, action) => {
      const searchValue = action.payload;
      state.optionsSearchValue = searchValue;
    },
    // 编辑组件
    onStartEditBlock: (state, action) => {
      // #region debug-point A:open-drawer
      fetch("http://127.0.0.1:7777/event", {
        method: "POST",
        body: JSON.stringify({
          sessionId: "edit-drawer-lag",
          runId: "pre-fix",
          hypothesisId: "A",
          location: "blockEditSlice.ts:onStartEditBlock",
          msg: "[DEBUG] open edit drawer",
          data: { blockId: action.payload?.id, type: action.payload?.type },
          ts: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
      const blockItem = action.payload;
      state.currentBlock = block.migratePanelOptions(cloneDeep(blockItem));
    },
    // 设置数据查询状态
    onDataLoad: (state, action) => {
      state.dataLoading = action.payload;
    },
    // 新增卡片
    onNewBlock: (state, action) => {
      const { layout, type, boardId, subType, name } = action.payload;
      const newItem = block.createNewBlock(layout, type, boardId);
      state.currentBlock =
        type === BlockType.functionRender
          ? withFunctionRender(newItem, subType, name)
          : newItem;
    },
    // 更新组件属性
    onUpdateEditBlock: (state, action) => {
      const { path, value } = action.payload;
      // 值未变化时跳过：每次更新都会 cloneDeep 整卡并触发抽屉整体重渲染、
      // 预览图表销毁重建，冗余 dispatch 会造成页面卡顿
      if (isEqual(get(state.currentBlock, path), value)) {
        return;
      }
      // #region debug-point A:update-dispatch
      fetch("http://127.0.0.1:7777/event", {
        method: "POST",
        body: JSON.stringify({
          sessionId: "edit-drawer-lag",
          runId: "pre-fix",
          hypothesisId: "A",
          location: "blockEditSlice.ts:onUpdateEditBlock",
          msg: "[DEBUG] edit block updated",
          data: { path },
          ts: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
      if (!state.currentBlock) {
        return;
      }
      const curBlock = cloneDeep(state.currentBlock);
      set(curBlock, path, value);
      state.currentBlock = curBlock;
      // #region debug-point A:update-done
      fetch("http://127.0.0.1:7777/event", {
        method: "POST",
        body: JSON.stringify({
          sessionId: "edit-drawer-lag",
          runId: "pre-fix",
          hypothesisId: "A",
          location: "blockEditSlice.ts:onUpdateEditBlock:done",
          msg: "[DEBUG] edit block update done",
          data: { path },
          ts: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
    },
    // 更新配置时间、
    onUpdateConfigTime: (state, action) => {
      const { startTime, endTime, relativeTime } = action.payload;
      if (relativeTime) {
        const range = time.parseShortcutValue(relativeTime);
        if (range) {
          const [sTime, eTime] = range;
          state.startTime = sTime;
          state.endTime = eTime;
          state.relativeTime = relativeTime;
        }
      } else {
        state.startTime = startTime;
        state.endTime = endTime;
        state.relativeTime = relativeTime;
      }
      state.refreshTime = Math.random();
    },
    // 同步更新
    onSetEditBlock: (state, action) => {
      const newBlock = action.payload;
      state.currentBlock = newBlock;
    },
    // 关闭配置弹框
    onClose: (state) => {
      state.currentBlock = undefined;
      state.optionsSearchValue = "";
      state.dataLoading = false;
      state.saveLoading = false;
    },
    // 切换图表类型
    onSwitchBlockType: (state, action) => {
      const type = action.payload;
      const currentBlock = state.currentBlock;
      if (!currentBlock) {
        return;
      }
      const options = currentBlock.options || {};
      const blockOptions = get(options, type);
      if (!blockOptions) {
        const conf = block.getDefaultBlockConf(type);
        state.currentBlock = {
          ...currentBlock,
          type,
          showTitle: conf.showTitle ?? currentBlock.showTitle,
          options: {
            ...currentBlock.options,
            ...conf.options,
          },
        };
      } else {
        state.currentBlock = { ...currentBlock, type };
      }
    },
  },
  extraReducers: (bulder) => {
    bulder
      .addCase(onAddBlock.pending, (state) => {
        state.saveLoading = true;
      })
      .addCase(onAddBlock.fulfilled, (state, action) => {
        const { newBlock, fromSaveButton } = action.payload;

        if (newBlock && newBlock?.id != "new") {
          if (fromSaveButton) {
            state.currentBlock = undefined;
            state.optionsSearchValue = "";
          } else {
            state.currentBlock = newBlock;
          }
        }
        state.saveLoading = false;
      })
      .addCase(onAddBlock.rejected, (state) => {
        state.saveLoading = false;
      })
      .addCase(onEditBlock.pending, (state) => {
        state.dataLoading = true;
      })
      .addCase(onEditBlock.fulfilled, (state, action) => {
        state.dataLoading = false;
        state.currentBlock = undefined;
        state.optionsSearchValue = "";
        // 与关闭配置抽屉在同一次更新中标记，避免预览卡片在卸载前多发一次请求
        const blockId = action.payload?.id;
        if (blockId) {
          state.blockRefreshKeys = {
            ...state.blockRefreshKeys,
            [blockId]: Date.now(),
          };
        }
      })
      .addCase(onEditBlock.rejected, (state) => {
        state.dataLoading = false;
      });
  },
});

export const {
  onShowAdd,
  onSetAddBlockContext,
  onStartEditBlock,
  onDataLoad,
  onUpdateEditBlock,
  onAddBlockSearch,
  onSwitchAddType,
  onOptionsSearch,
  onNewBlock,
  onClose,
  onSetEditBlock,
  onSwitchBlockType,
  onUpdateConfigTime,
} = blockEditSlice.actions;

export default blockEditSlice.reducer;

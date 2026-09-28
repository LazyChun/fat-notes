/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:32:08
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 00:32:08
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { onRemoveBlock } from "reducers/board/boardSlice";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";
import { RootState } from "reducers/store";
import { block } from "utils";
import { isComponentMissingMessage } from "@/utils/apiMessage";

// 删除卡片
export const onDeleteBlock = createAsyncThunk(
  "block/delete",
  async (params: Block.Item, thunkAPI) => {
    const { board } = thunkAPI.getState() as RootState;
    const boardData = board?.boards?.find((b) => b.id === params.boardId);
    const blocks = boardData?.blocks || [];
    // 布局类组件递归获取所有子组件ID
    const childIds = block.isLayoutBlock(params.type)
      ? block.getAllChildrenBlockIds(blocks, [params.id])
      : [];
    const allDeleteIds = [...childIds, params.id];

    const pluginBoardApi = getPluginBoardApi(params.boardId);
    if (pluginBoardApi?.deleteCard) {
      for (const deleteId of allDeleteIds) {
        await pluginBoardApi.deleteCard(deleteId);
      }
    } else {
      const resp = await $.post<Block.Item[]>("app/block/deleteBlock", {
        id: params.id,
        boardId: params.boardId,
      });
      if (!resp.isOk && !isComponentMissingMessage(resp.message)) {
        return params;
      }
    }

    // 从 Redux store 中移除所有已删除的组件（自身+子组件）
    for (const deleteId of allDeleteIds) {
      const deleteBlock = blocks.find((w) => w.id === deleteId);
      if (deleteBlock) {
        thunkAPI.dispatch(onRemoveBlock(deleteBlock));
      }
    }
  },
);

// 克隆卡片
export const onCloneBlock = createAsyncThunk("block/clone", async () => {});

export const blockSlice = createSlice<
  BlockState.Value,
  SliceCaseReducers<BlockState.Value>,
  string,
  SliceSelectors<BlockState.Value>
>({
  name: "blockEdit",
  initialState: {},
  reducers: {},
  extraReducers: (buider) => {
    buider
      .addCase(onCloneBlock.fulfilled, () => {})
      .addCase(onDeleteBlock.fulfilled, () => {});
  },
});

export const {} = blockSlice.actions;

export default blockSlice.reducer;

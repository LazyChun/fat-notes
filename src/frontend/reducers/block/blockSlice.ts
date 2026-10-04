/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:32:08
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-10-01 21:53:38
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import {
  onAcceptBoardSnapshot,
  onRemoveBlock,
  onUpdateBlocks,
  wasBoardDirty,
} from "reducers/board/boardSlice";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";
import { RootState } from "reducers/store";
import { block } from "utils";
import { isComponentMissingMessage } from "@/utils/apiMessage";
import { BlockType } from "enums";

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

    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      params.boardId,
    );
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
    if (!dirtyBefore) {
      thunkAPI.dispatch(onAcceptBoardSnapshot(params.boardId));
    }
  },
);

// 克隆卡片
export const onCloneBlock = createAsyncThunk(
  "block/clone",
  async (params: Block.Item, thunkAPI) => {
    const { board } = thunkAPI.getState() as RootState;
    const boardData = board?.boards?.find((b) => b.id === params.boardId);
    const blocks = boardData?.blocks || [];
    // 布局类组件递归获取所有子组件
    const childIds = block.isLayoutBlock(params.type)
      ? block.getAllChildrenBlockIds(blocks, [params.id])
      : [];
    const sourceIds = [...childIds, params.id];
    const sourceBlocks = blocks.filter((b) => sourceIds.includes(b.id));
    if (!sourceBlocks.length) {
      return;
    }
    // 深拷贝并生成新id
    const cloned = block.cloneBlocksForImport(sourceBlocks, params.boardId);
    const newBlockId = cloned.idMap[params.id];
    const newBlock = cloned.blocks.find((b) => b.id === newBlockId);
    if (!newBlock) {
      return;
    }
    // 标题追加克隆后缀便于区分
    const cloneText = window.i18n?.text("common.clone") || "clone";
    if (params.title) {
      newBlock.title = `${params.title} (${cloneText})`;
    }
    // 数据源组件克隆后，表自动变成非私有
    if (newBlock.type === BlockType.dbSource) {
      (newBlock.options?.dbSource?.dsInfo?.tables || []).forEach((t) => {
        t.privateDbTable = false;
      });
    }
    // 是否在容器内
    const inContainer = blocks.some(
      (b) =>
        b.id !== params.id &&
        block.isLayoutBlock(b.type) &&
        block.isChildBlock(blocks, b, params.id),
    );
    let nextBlocks = blocks;
    if (inContainer) {
      // 容器内组件克隆后仍放入原容器，追加到原组件之后
      nextBlocks = block.transferBox(blocks, params.id, (box) => {
        const rels = box.blocks || [];
        const relIndex = rels.findIndex((w) => w.id === params.id);
        const newRels = [...rels];
        newRels.splice(relIndex + 1, 0, { id: newBlockId });
        return { ...box, blocks: newRels };
      });
    } else {
      // 看板级组件克隆后放到原组件下方
      newBlock.layout = {
        ...newBlock.layout,
        y: (params?.layout?.y || 0) + (params?.layout?.h || 1),
      };
    }
    // transferBox 仅会更新直接父容器，找出被更新的父组件用于持久化
    const updatedParentIndex = nextBlocks.findIndex(
      (b, index) => b !== blocks[index],
    );
    const updatedParent =
      updatedParentIndex >= 0 ? nextBlocks[updatedParentIndex] : undefined;

    const pluginBoardApi = getPluginBoardApi(params.boardId);
    if (pluginBoardApi?.createCard) {
      for (const item of cloned.blocks) {
        await pluginBoardApi.createCard(item);
      }
      if (updatedParent && pluginBoardApi.updateCard) {
        await pluginBoardApi.updateCard(updatedParent);
      }
    } else {
      const resp = await $.post("app/block/cloneBlock", {
        boardId: params.boardId,
        inputs: cloned.blocks,
      });
      if (!resp.isOk) {
        return;
      }
      if (updatedParent) {
        await $.post("app/block/editBlock", { ...updatedParent });
      }
    }

    // 更新看板数据（含更新后的父容器与克隆的组件）
    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      params.boardId,
    );
    thunkAPI.dispatch(onUpdateBlocks(nextBlocks.concat(cloned.blocks)));
    if (!dirtyBefore) {
      thunkAPI.dispatch(onAcceptBoardSnapshot(params.boardId));
    }
  },
);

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

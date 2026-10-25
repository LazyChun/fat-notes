/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:26:57
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 00:29:29
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { cloneDeep, head } from "lodash";
import { RootState } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { action as actionUtils, basic, tree, chars, block } from "utils";
import { BlockType } from "enums";

// 加载触发方式
export const onLoadTriggers = createAsyncThunk(
  "action/loadTriggers",
  async () => {
    const resp = await $.post<BlockAction.Trigger[]>(
      "app/block/allActionTriggers",
    );
    if (resp.isOk) {
      return resp.data;
    }
    return [];
  },
);

// 移动事件菜单
export const onMoveAction = createAsyncThunk(
  "action/moveAction",
  async (
    params: {
      // 原始事件id
      originalId: string;
      // 目标事件id
      targetId: string;
      // 是否是平级移动
      dropToGap: boolean;
      // 移动释放位置
      dropPostion: number;
    },
    thunkAPI,
  ) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const actions = blockAction.actions || [];

    let tAction = actions.find((item) => item.id === params.targetId);
    let oAction = cloneDeep(
      actions.find((item) => item.id === params.originalId),
    );
    // 与目标同级
    if (params.dropToGap) {
      oAction.parentId = tAction.parentId;
    } else {
      oAction.parentId = tAction.id;
    }
    // 先移除原事件
    const newActions = actions.filter((item) => item.id !== params.originalId);
    // 目标事件的位置
    const tIndex = newActions.findIndex((item) => item.id === params.targetId);
    if (params.dropPostion == -1) {
      // 插入到目标事件上方
      newActions.splice(tIndex, 0, oAction);
    } else {
      //在插入到目标事件下方
      newActions.splice(tIndex + 1, 0, oAction);
    }
    thunkAPI.dispatch(onEditActions({ actions: newActions }));
  },
);

// 删除事件
export const onRemoveAction = createAsyncThunk(
  "action/remvoeAction",
  async (params: { actionId: string }, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const actions = blockAction.actions || [];
    const actionTreeNodes = blockAction.actionTreeNodes || [];
    const deletedTreeNode = cloneDeep(
      tree.findTreeNode(actionTreeNodes, params.actionId),
    );
    if (deletedTreeNode) {
      const deletedActions: Block.Action[] = tree.treeToList<Block.Action>([
        deletedTreeNode,
      ]);
      const newActions = actions.filter(
        (item) => !deletedActions.map((i) => i.id).includes(item.id),
      );
      thunkAPI.dispatch(onEditActions({ actions: newActions }));
    }
  },
);

// 添加事件
export const onAddAction = createAsyncThunk(
  "action/addAction",
  async (params: { parentId?: string; namePrefix: string }, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const actions = blockAction.actions;
    const newActionName = chars.getNewText(
      actions.map((item) => item.name),
      params.namePrefix,
    );
    const blockType = blockAction.currentBlock?.type || "";
    const flowBlock = block.isFlowBlock(blockType);
    const codeBlock = block.isScriptRelateBlock(blockType);
    // 默认取这张卡片自己支持的第一种事件，不能写死成跳转
    const defaultActionId = actionUtils.getSupportedActionIds(blockType)[0];
    const newAction: Block.Action = {
      id: basic.uuid(),
      parentId: params?.parentId,
      enable: true,
      type: "custom",
      actionId: defaultActionId || "",
      trigger:
        blockType === BlockType.timeFilter
          ? "onChange"
          : flowBlock || codeBlock
            ? "output"
            : undefined,
      name: newActionName,
      link: {
        type: "menu",
        displayWay: "drawer",
      },
    };

    let actionTreeNodes = cloneDeep(blockAction.actionTreeNodes) || [];
    const parentNode = tree.findTreeNode(actionTreeNodes, params.parentId);
    if (parentNode) {
      let children = parentNode.children;
      children.push({ key: newAction.id, ...newAction });
    } else {
      actionTreeNodes.push({
        key: newAction.id,
        ...newAction,
        parentId: undefined,
        children: [],
      });
    }
    const newActions = actionUtils.treeNodeToActions(actionTreeNodes);
    // 必须等保存完成、state.actions 包含新事件后再选中，否则右侧配置面板会基于旧 actions 并发保存，覆盖掉新事件
    const { newBlock } = await thunkAPI
      .dispatch(onEditActions({ actions: newActions }))
      .unwrap();
    const saved = !!newBlock?.actions?.some(
      (item) => item.id === newAction.id,
    );
    return { newAction: saved ? newAction : undefined };
  },
);

// 修改事件名称
export const onEditActionName = createAsyncThunk(
  "action/editName",
  async (params: { actionId: string; actionName: string }, thunkAPI) => {
    const { actionId, actionName } = params;
    const { blockAction } = thunkAPI.getState() as RootState;
    const actions = blockAction.actions || [];
    const newActions = actions.map((item) => {
      if (item.id === actionId) {
        return { ...item, name: actionName };
      }
      return item;
    });
    thunkAPI.dispatch(onEditActions({ actions: newActions }));
  },
);

// 编辑事件内容
export const onEditAction = createAsyncThunk(
  "action/editAction",
  async (params: Block.Action, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const actions = blockAction.actions || [];
    const newActions = actions.map((item) => {
      if (item.id === params.id) {
        return params;
      }
      return item;
    });
    thunkAPI.dispatch(onEditActions({ actions: newActions }));
  },
);

const onEditActions = createAsyncThunk(
  "action/editActions",
  async (params: { actions: Block.Action[] }, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const currentBlock = blockAction.currentBlock;
    if (!currentBlock) {
      return {
        newBlock: currentBlock,
      };
    }
    const resp = await $.post<Block.Item>("app/block/editActions", {
      id: currentBlock.id,
      boardId: currentBlock.boardId,
      actions: params.actions,
    });
    if (resp.isOk) {
      const newBlock = resp.data;
      return { newBlock };
    } else {
      // 失败则重置
      return { newBlock: currentBlock };
    }
  },
);

// 编辑当前卡片PipeLines
export const onEditLines = createAsyncThunk(
  "action/editLines",
  async (params: { lines: Block.Pipeline[] }, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const currentBlock = blockAction.currentBlock;
    if (!currentBlock) {
      return {
        newBlock: currentBlock,
      };
    }
    const resp = await $.post<Block.Item>("app/block/editLines", {
      id: currentBlock.id,
      boardId: currentBlock.boardId,
      lines: params.lines,
    });
    if (resp.isOk) {
      const newBlock = { ...resp.data, boardId: currentBlock.boardId };
      thunkAPI.dispatch(onUpdateBlock(newBlock));
      return { newBlock };
    } else {
      // 失败则重置
      return { newBlock: currentBlock };
    }
  },
);

// 编辑当前卡片的linkLines
export const onEditLinkLines = createAsyncThunk(
  "action/editLinkLines",
  async (params: { linkLines: Block.LinkLine[] }, thunkAPI) => {
    const { blockAction } = thunkAPI.getState() as RootState;
    const currentBlock = blockAction.currentBlock;
    if (!currentBlock) {
      return {
        newBlock: currentBlock,
      };
    }
    const resp = await $.post<Block.Item>("app/block/editLinkLines", {
      id: currentBlock.id,
      boardId: currentBlock.boardId,
      linkLines: params.linkLines,
    });
    if (resp.isOk) {
      const newBlock = resp.data;
      return { newBlock };
    } else {
      // 失败则重置
      return { newBlock: currentBlock };
    }
  },
);

export const blockActionSlice = createSlice<
  BlockActionState.Value,
  SliceCaseReducers<BlockActionState.Value>,
  string,
  SliceSelectors<BlockActionState.Value>
>({
  name: "blockAction",
  initialState: {
    dataLoading: false,
    saveLoading: false,
    actionTreeNodes: [],
    actions: [],
    expandedKeys: [],
    allTriggers: [],
  },
  reducers: {
    onShow: (state, action) => {
      const block: Block.Item = action.payload;
      state.currentBlock = cloneDeep(block);
      // 过滤掉为空的action
      const actions = block.actions?.filter((item) => item) || [];
      state.selectedKey = head(actions)?.id;
      state.selectedAction = head(actions);
      state.actions = actions;
      state.actionTreeNodes = actionUtils.actionsToTreeNode(actions);
    },
    onClose: (state) => {
      state.currentBlock = undefined;
      state.dataLoading = false;
      state.saveLoading = false;
      state.selectedKey = undefined;
      state.selectedAction = undefined;
      state.actionTreeNodes = [];
      state.selectedPipeline = undefined;
      state.searchValue = undefined;
      state.expandedKeys = [];
    },
    onUpdateSearchValue: (state, action) => {
      const searchValue = action.payload;
      state.searchValue = searchValue;
    },
    onExpandKeys: (state, action) => {
      const keys = action.payload;
      state.expandedKeys = keys;
    },
    onSelectAction: (state, action) => {
      const selectedKey = action.payload;
      const actions = state.actions;
      const selectedAction = actions.find((item) => item.id === selectedKey);
      if (selectedAction) {
        state.selectedKey = selectedKey;
        state.selectedAction = selectedAction;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onEditActions.fulfilled, (state, action) => {
        const { newBlock } = action.payload;
        state.currentBlock = newBlock;
        const actions = newBlock.actions || [];
        state.actions = actions;
        const selectedAction = actions.find(
          (item) => item.id === state.selectedAction?.id,
        );
        if (!selectedAction) {
          state.selectedAction = undefined;
          state.selectedKey = undefined;
        }
        if (selectedAction) {
          state.selectedAction = selectedAction;
        }
        state.actionTreeNodes = actionUtils.actionsToTreeNode(actions);
      })
      .addCase(onAddAction.pending, (state, action) => {
        const { parentId } = action.meta.arg;
        if (parentId && !state.expandedKeys.includes(parentId)) {
          state.expandedKeys = [...state.expandedKeys, parentId];
        }
      })
      .addCase(onAddAction.fulfilled, (state, action) => {
        const newAction = state.actions.find(
          (item) => item.id === action.payload.newAction?.id,
        );
        if (newAction) {
          state.selectedKey = newAction.id;
          state.selectedAction = newAction;
        }
      })
      .addCase(onEditLines.fulfilled, (state, action) => {
        const { newBlock } = action.payload;
        state.currentBlock = newBlock;
      })
      .addCase(onEditLinkLines.fulfilled, (state, action) => {
        const { newBlock } = action.payload;
        state.currentBlock = newBlock;
      })
      .addCase(onLoadTriggers.fulfilled, (state, action) => {
        state.allTriggers = action.payload;
      });
  },
});

export const {
  onShow,
  onClose,
  onUpdateSearchValue,
  onExpandKeys,
  onSelectAction,
} = blockActionSlice.actions;

export default blockActionSlice.reducer;

/*
 * @Description: 快捷输入状态管理与快捷创建卡片
 * @author AgentCode
 * @date 2026-09-15
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { RootState } from "reducers/store";
import {
  onAcceptBoardSnapshot,
  onAddBlockToBoard,
  onUpdateBlocks,
  wasBoardDirty,
} from "reducers/board/boardSlice";
import { quickInput, block, board as boardUtils } from "utils";
import { BlockType, DEFAULT_BLOCK_SIZE } from "enums";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";

/**
 * 快捷输入浮层状态 - AgentCode
 */
export interface QuickInputStateValue {
  // 是否展示
  visible: boolean;
  // 目标看板id
  boardId?: string;
  // 目标容器 boxId（看板根节点时为 undefined）
  boxId?: string;
  // 触发位置（相对视口坐标，用于浮层定位）
  position?: { x: number; y: number };
  // 创建中
  creating: boolean;
  // 最近一次解析错误
  error?: string;
}

/**
 * 打开快捷输入时的载荷 - AgentCode
 */
export interface OpenQuickInputPayload {
  boardId: string;
  boxId?: string;
  position?: { x: number; y: number };
}

/**
 * 占位卡片 id，创建成功后由 bindToLayoutBlocks 替换为真实 id - AgentCode
 */
const NEW_BLOCK_PLACEHOLDER_ID = "new";

/**
 * 计算追加到目标容器底部的网格布局 - AgentCode
 */
const buildAppendLayout = (
  type: string | undefined,
  siblingBlocks: Block.Item[],
): Block.GridLayout => {
  const markdownSize = DEFAULT_BLOCK_SIZE[BlockType.markdown];
  const maxBottom = siblingBlocks.reduce((max, item) => {
    const bottom =
      Number(item?.layout?.y || 0) + Number(item?.layout?.h || 1);
    return bottom > max ? bottom : max;
  }, 0);
  const w = type ? boardUtils.getBlockW(type) : markdownSize.w;
  const h = type ? boardUtils.getBlockH(type) : markdownSize.h;
  return { i: NEW_BLOCK_PLACEHOLDER_ID, x: 0, y: maxBottom, w, h };
};

/**
 * 快捷创建卡片 - AgentCode
 */
export const onQuickCreateBlock = createAsyncThunk(
  "quickInput/createBlock",
  async (
    params: {
      text: string;
      i18nText: (
        key: string,
        values?: Record<string, string | number>,
      ) => string;
    },
    thunkAPI,
  ) => {
    const { i18nText } = params;
    const state = thunkAPI.getState() as RootState;
    const { boardId, boxId } = state.quickInput;
    if (!boardId) {
      return { error: i18nText("block.quickInput.error.noBoard") };
    }

    const dsSources = state.ds.sources || [];
    const parse = quickInput.parseQuickInput(params.text, {
      i18nText,
      dsSources,
    });
    if (parse.error) {
      return { error: parse.error };
    }

    const board = state.board.boards.find((b) => b.id === boardId);
    const allBlocks = board?.blocks || [];

    // 目标容器 ItemsBox - AgentCode
    let targetBox: BlockOptions.ItemsBox | undefined;
    if (boxId) {
      block.transferBoxByBoxId(allBlocks, boxId, (box) => {
        targetBox = box;
        return box;
      });
    }

    // 计算布局位置：追加到目标盒子底部 - AgentCode
    const type = parse.isCommand ? parse.blockType : BlockType.markdown;
    const boxBlocks = targetBox
      ? block.getBoxBlocks(allBlocks, targetBox)
      : block.filterBoardBlocks(allBlocks);

    const newBlock = quickInput.buildBlockFromParse(parse, {
      boardId,
      layout: buildAppendLayout(type, boxBlocks),
    });
    if (!newBlock) {
      return { error: i18nText("block.quickInput.error.createFailed") };
    }

    const dirtyBefore = wasBoardDirty(
      thunkAPI.getState() as RootState,
      boardId,
    );
    // 容器场景：先在目标 box 中占位，创建成功后由 onAddBlockToBoard 绑定真实id - AgentCode
    if (boxId && targetBox) {
      const nextBlocks = block.transferBoxByBoxId(allBlocks, boxId, (box) => ({
        ...box,
        blocks: box.blocks.concat({ id: NEW_BLOCK_PLACEHOLDER_ID }),
      }));
      thunkAPI.dispatch(onUpdateBlocks(nextBlocks));
    }

    /**
     * 创建失败时清理 box 中的占位 - AgentCode
     */
    const clearPlaceholder = () => {
      if (!boxId) return;
      const latest =
        (thunkAPI.getState() as RootState).board.boards.find(
          (b) => b.id === boardId,
        )?.blocks || allBlocks;
      const cleared = block.transferBoxByBoxId(latest, boxId, (box) => ({
        ...box,
        blocks: box.blocks.filter((rel) => rel.id !== NEW_BLOCK_PLACEHOLDER_ID),
      }));
      thunkAPI.dispatch(onUpdateBlocks(cleared));
    };

    // 插件看板创建
    const pluginBoardApi = getPluginBoardApi(boardId);
    if (pluginBoardApi?.createCard) {
      try {
        const created = (await pluginBoardApi.createCard(
          newBlock,
        )) as Block.Item;
        thunkAPI.dispatch(onAddBlockToBoard(created));
        if (!dirtyBefore && !boxId) {
          thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
        }
        return { block: created };
      } catch (error) {
        console.error(error);
        clearPlaceholder();
        return { error: i18nText("block.quickInput.error.createFailed") };
      }
    }

    const resp = await $.post<Block.Item>("app/block/addBlock", {
      ...newBlock,
    });
    if (resp.isOk && resp.data) {
      thunkAPI.dispatch(onAddBlockToBoard(resp.data));
      if (!dirtyBefore && !boxId) {
        thunkAPI.dispatch(onAcceptBoardSnapshot(boardId));
      }
      return { block: resp.data };
    }
    clearPlaceholder();
    return {
      error: resp.message || i18nText("block.quickInput.error.createFailed"),
    };
  },
);

export const quickInputSlice = createSlice<
  QuickInputStateValue,
  SliceCaseReducers<QuickInputStateValue>,
  string,
  SliceSelectors<QuickInputStateValue>
>({
  name: "quickInput",
  initialState: {
    visible: false,
    boardId: undefined,
    boxId: undefined,
    position: undefined,
    creating: false,
    error: undefined,
  },
  reducers: {
    // 打开快捷输入
    onOpenQuickInput: (state, action) => {
      const { boardId, boxId, position } =
        action.payload as OpenQuickInputPayload;
      state.visible = true;
      state.boardId = boardId;
      state.boxId = boxId;
      state.position = position;
      state.error = undefined;
    },
    // 关闭快捷输入
    onCloseQuickInput: (state) => {
      state.visible = false;
      state.boardId = undefined;
      state.boxId = undefined;
      state.position = undefined;
      state.error = undefined;
      state.creating = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onQuickCreateBlock.pending, (state) => {
        state.creating = true;
        state.error = undefined;
      })
      .addCase(onQuickCreateBlock.fulfilled, (state, action) => {
        state.creating = false;
        if (action.payload?.error) {
          state.error = action.payload.error;
          return;
        }
        state.visible = false;
        state.boardId = undefined;
        state.boxId = undefined;
        state.position = undefined;
      })
      .addCase(onQuickCreateBlock.rejected, (state) => {
        state.creating = false;
        state.error =
          window.i18n?.text?.("block.quickInput.error.createFailed") ||
          "卡片创建失败";
      });
  },
});

export const { onOpenQuickInput, onCloseQuickInput } = quickInputSlice.actions;

export default quickInputSlice.reducer;

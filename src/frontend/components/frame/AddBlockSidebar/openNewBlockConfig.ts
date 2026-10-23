import type { AppDispatch, RootState } from "reducers/store";
import {
  onNewBlock,
  onShowAdd,
  onUpdateConfigTime,
} from "reducers/block/blockEditSlice";
import { block as blockUtils, board as boardUtils } from "utils";
import { getBoardCanvasTime } from "@/utils/boardCanvasTime";

const DEFAULT_COLS = 24;

export interface OpenNewBlockParams {
  type: string;
  subType?: string;
  name?: string;
}

const resolveTargetBoardId = (state: RootState) => {
  const contextBoardId = state.blockEdit.addBlockContext?.boardId;
  if (contextBoardId) {
    return contextBoardId;
  }
  const panels = state.workFrame.splitPanels || [];
  const panel =
    panels.find((item) => item.id === state.workFrame.activePanelId) ||
    panels[0];
  const tab = panel?.tabs?.find((item) => item.id === panel.activeTabId);
  return tab?.boardId || "";
};

// 单击组件：按当前仪表盘布局占位，并打开卡片配置抽屉（保存后才落库） - AgentCode
export const openNewBlockConfig =
  (params: OpenNewBlockParams) =>
  (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState();
    if (state.settings.previewMode) {
      return;
    }
    const boardId = resolveTargetBoardId(state);
    if (!boardId) {
      return;
    }
    const detail = state.board.boards.find((item) => item.id === boardId);
    const rootBlocks = blockUtils.filterBoardBlocks(detail?.blocks || []);
    const w = boardUtils.getBlockW(params.type);
    const h = boardUtils.getBlockH(params.type);
    const pos = boardUtils.findOpenLayout(
      rootBlocks,
      w,
      h,
      detail?.clos || DEFAULT_COLS,
    );
    dispatch(
      onNewBlock({
        layout: {
          i: "new",
          x: pos.x,
          y: pos.y,
          w,
          h,
        },
        type: params.type,
        boardId,
        subType: params.subType,
        name: params.name,
      }),
    );
    const canvasTime = getBoardCanvasTime(boardId);
    const configTime =
      canvasTime && (canvasTime.relativeTime || canvasTime.startTime)
        ? canvasTime
        : { relativeTime: "/y", startTime: "", endTime: "" };
    dispatch(onUpdateConfigTime(configTime));
    dispatch(onShowAdd(false));
  };

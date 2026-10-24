import { head, isEmpty } from "lodash";
import type { RootState } from "reducers/store";

// 当前工作区里正在查看的仪表文件
export const selectActiveBoardId = (state: RootState) => {
  const panels = state.workFrame.splitPanels || [];
  if (isEmpty(panels)) {
    return "";
  }
  const panel =
    panels.find((item) => item.id === state.workFrame.activePanelId) ||
    head(panels);
  const tab = panel?.tabs?.find((item) => item.id === panel.activeTabId);
  return tab?.boardId || "";
};

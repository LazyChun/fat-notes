/*
 * @Author: lazychun
 * @Date: 2026-09-14 18:15:03
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 18:15:03
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { cloneDeep, head, isEmpty, pick } from "lodash";
import { RootState } from "reducers/store";
import { basic, time, layout } from "utils";
import { onLoadCatalogs } from "reducers/book/bookSlice";

// 创建新的文件
export const onCreateNew = createAsyncThunk(
  "/layout/work/createNew",
  async (_, thunkAPI) => {
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const panels = workFrame.splitPanels;
    const name = `新建文件_${time.now()}`;
    const resp = await $.post<Blocksboard.Item>(`app/board/createBoard/`, {
      name,
      type: "dashboard",
    });
    if (resp.isOk) {
      // 新建文件id
      const newBoardId = resp.data.id;
      const newPage: WorkFrameState.Page = {
        id: basic.uuid(),
        boardId: newBoardId,
      };
      const newPanel: WorkFrameState.SplitPanel = {
        id: basic.uuid(),
        tabs: [newPage],
        activeTabId: newPage.id,
        widthRatio: 100,
      };
      // 新panel
      const newPanels = [...panels, newPanel];
      const newFrame = {
        ...frame,
        splitPanels: newPanels,
        activePanelId: workFrame.activePanelId,
      };
      await $.post(
        "app/layout/saveLayout",
        pick(newFrame, layout.getLayoutConfKeys()),
      );
      thunkAPI.dispatch(onInitSplitPanels(newPanels));
      // 新建文件后，重新加载数据目录
      thunkAPI.dispatch(onLoadCatalogs({ noLoading: true }));
    } else {
      console.error(resp.message);
    }
  },
);

// 删除新文件
export const onDeleteNew = createAsyncThunk(
  "layout/work/deleteNew",
  async (_, thunkAPI) => {},
);

// 批量关闭页签
export const onCloseTabs = createAsyncThunk(
  "layout/work/closeTabs",
  async (params: { panelId: string; tabIds: string[] }, thunkAPI) => {
    const removeIds = params.tabIds.filter(Boolean);
    if (isEmpty(removeIds)) {
      return;
    }
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const panels = cloneDeep(workFrame.splitPanels);
    const panel = panels.find((p) => p.id === params.panelId);
    if (!panel) {
      console.error("面板未找到");
      return;
    }

    const removeSet = new Set(removeIds);
    const kept = panel.tabs.filter((t) => !removeSet.has(t.id));
    if (kept.length === panel.tabs.length) {
      return;
    }

    // 若关掉当前激活页签，则改选剩余最后一个
    if (removeSet.has(panel.activeTabId)) {
      panel.activeTabId = isEmpty(kept) ? "" : kept[kept.length - 1].id;
    }
    panel.tabs = kept;

    const newFrame = {
      ...frame,
      splitPanels: panels,
      activePanelId: workFrame.activePanelId,
    };
    await $.post(
      "app/layout/saveLayout",
      pick(newFrame, layout.getLayoutConfKeys()),
    );
    thunkAPI.dispatch(onInitSplitPanels(panels));
  },
);

// 关闭页签
export const onCloseTab = createAsyncThunk(
  "layout/work/closeTab",
  async (params: { panelId: string; tabId: string }, thunkAPI) => {
    await thunkAPI.dispatch(
      onCloseTabs({ panelId: params.panelId, tabIds: [params.tabId] }),
    );
  },
);

// 关闭已删除文件对应的页签，当前页被关掉时改选剩余页签
export const onCloseBoards = createAsyncThunk(
  "layout/work/closeBoards",
  async (boardIds: string[], thunkAPI) => {
    const removed = new Set(boardIds.filter(Boolean));
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const panels = cloneDeep(workFrame.splitPanels);
    const closedTabIds: string[] = [];
    let changed = false;
    panels.forEach((panel) => {
      const kept = panel.tabs.filter((tab) => !removed.has(tab.boardId));
      if (kept.length === panel.tabs.length) {
        return;
      }
      changed = true;
      panel.tabs.forEach((tab) => {
        if (removed.has(tab.boardId)) {
          closedTabIds.push(tab.id);
        }
      });
      const activeKept = kept.some((tab) => tab.id === panel.activeTabId);
      panel.tabs = kept;
      if (!activeKept) {
        panel.activeTabId = isEmpty(kept) ? "" : kept[kept.length - 1].id;
      }
    });
    if (!changed) {
      return closedTabIds;
    }
    thunkAPI.dispatch(onInitSplitPanels(panels));
    const newFrame = {
      ...frame,
      splitPanels: panels,
      activePanelId: workFrame.activePanelId,
    };
    try {
      await $.post(
        "app/layout/saveLayout",
        pick(newFrame, layout.getLayoutConfKeys()),
      );
    } catch (error) {
      console.error(error);
    }
    return closedTabIds;
  },
);

// 重新排序页签
export const onReorderTab = createAsyncThunk(
  "layout/work/reorderTab",
  async (
    params: { panelId: string; fromTabId: string; toTabId: string },
    thunkAPI,
  ) => {
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const panels = cloneDeep(workFrame.splitPanels);
    const { panelId, fromTabId, toTabId } = params;
    const panel = panels.find((p) => p.id === panelId);
    if (!panel) {
      console.error("面板未找到");
      return;
    }
    const fromIndex = panel.tabs.findIndex((t) => t.id === fromTabId);
    const toIndex = panel.tabs.findIndex((t) => t.id === toTabId);
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
      return;
    }
    const nextTabs = [...panel.tabs];
    const [moved] = nextTabs.splice(fromIndex, 1);
    nextTabs.splice(toIndex, 0, moved);
    panel.tabs = nextTabs;

    const newFrame = {
      ...frame,
      splitPanels: panels,
      activePanelId: workFrame.activePanelId,
    };
    await $.post(
      "app/layout/saveLayout",
      pick(newFrame, layout.getLayoutConfKeys()),
    );
    thunkAPI.dispatch(onInitSplitPanels(panels));
  },
);

export const onSplitLeft = createAsyncThunk("1", async () => {});

export const workSlice = createSlice<
  WorkFrameState.Value,
  SliceCaseReducers<WorkFrameState.Value>,
  string,
  SliceSelectors<WorkFrameState.Value>
>({
  name: "workPages",
  initialState: {
    activePanelId: "",
    splitPanels: [],
  },
  reducers: {
    // 设置激活的panelId
    onSetActivePanelId: (state, action) => {
      state.activePanelId = action.payload;
    },
    // 初始化panels
    onInitSplitPanels: (state, action) => {
      state.splitPanels = action.payload;
    },
    // 激活tab
    _onActiveTab: (state, action) => {
      const { panelId, tabId } = action.payload;
      const splitPanel = state.splitPanels.find(
        (panel) => panel.id === panelId,
      );
      splitPanel.activeTabId = tabId;
      state.splitPanels = state.splitPanels;
      state.activePanelId = panelId;
    },
    // 切换Board
    _onSwitchBoard: (state, action) => {
      const boardId = action.payload;
      const splitPanels = state.splitPanels;
      if (isEmpty(splitPanels)) {
        const newTabId = basic.uuid();
        const newSplitPanel: WorkFrame.SplitPanel = {
          id: basic.uuid(),
          activeTabId: newTabId,
          widthRatio: 100,
          tabs: [
            {
              id: newTabId,
              boardId,
              preview: true,
            },
          ],
        };
        state.splitPanels = [newSplitPanel];
        state.activePanelId = newSplitPanel.id;
      } else {
        const existedPanel = splitPanels.find((panel) =>
          panel.tabs.some((t) => t.boardId === boardId),
        );
        if (existedPanel) {
          const existedTab = existedPanel.tabs.find(
            (t) => t.boardId === boardId,
          );
          state.activePanelId = existedPanel.id;
          existedPanel.activeTabId = existedTab.id;
          state.splitPanels = [...state.splitPanels];
          return;
        }
        const activePanel =
          splitPanels.find((item) => item.id === state.activePanelId) ||
          head(splitPanels);
        state.activePanelId = activePanel.id;
        const tab = activePanel.tabs.find((t) => t.boardId === boardId);
        if (tab) {
          activePanel.activeTabId = tab.id;
        } else {
          const previewTab =
            activePanel.tabs.find((t) => t.preview) ||
            activePanel.tabs.find((t) => t.id === activePanel.activeTabId);
          if (previewTab) {
            previewTab.boardId = boardId;
            previewTab.preview = true;
            activePanel.activeTabId = previewTab.id;
          } else {
            const newTabId = basic.uuid();
            activePanel.tabs = [
              ...activePanel.tabs,
              { id: newTabId, boardId, preview: true },
            ];
            activePanel.activeTabId = newTabId;
          }
        }
      }
      state.splitPanels = [...state.splitPanels];
    },
    _onOpenBoard: (state, action) => {
      const boardId = action.payload;
      const splitPanels = state.splitPanels;
      if (isEmpty(splitPanels)) {
        const newTabId = basic.uuid();
        const newSplitPanel: WorkFrame.SplitPanel = {
          id: basic.uuid(),
          activeTabId: newTabId,
          widthRatio: 100,
          tabs: [
            {
              id: newTabId,
              boardId,
              preview: false,
            },
          ],
        };
        state.splitPanels = [newSplitPanel];
        state.activePanelId = newSplitPanel.id;
        state.splitPanels = [...state.splitPanels];
        return;
      }

      const existedPanel = splitPanels.find((panel) =>
        panel.tabs.some((t) => t.boardId === boardId),
      );
      if (existedPanel) {
        const existedTab = existedPanel.tabs.find((t) => t.boardId === boardId);
        existedTab.preview = false;
        existedPanel.activeTabId = existedTab.id;
        state.activePanelId = existedPanel.id;
        state.splitPanels = [...state.splitPanels];
        return;
      }

      const activePanel =
        splitPanels.find((item) => item.id === state.activePanelId) ||
        head(splitPanels);
      state.activePanelId = activePanel.id;

      const tab = activePanel.tabs.find((t) => t.boardId === boardId);
      if (tab) {
        tab.preview = false;
        activePanel.activeTabId = tab.id;
      } else {
        const newTabId = basic.uuid();
        activePanel.tabs = [
          ...activePanel.tabs,
          { id: newTabId, boardId, preview: false },
        ];
        activePanel.activeTabId = newTabId;
      }
      state.splitPanels = [...state.splitPanels];
    },
    // 在右侧split
    onSplitRight: (state, action) => {
      const originPanelId = action.payload;
      const originPanel = state.splitPanels.find((p) => p.id === originPanelId);
      const originPanelIndex = state.splitPanels.findIndex(
        (p) => p.id === originPanelId,
      );
      const newPanel = cloneDeep(originPanel);
      newPanel.id = basic.uuid() + new Date().getTime();
      newPanel.widthRatio = originPanel.widthRatio / 2;
      originPanel.widthRatio = newPanel.widthRatio;
      state.splitPanels.splice(originPanelIndex + 1, 0, newPanel);
    },
    // 在左侧split
    onSplitLeft1: (state, action) => {
      const originPanelId = action.payload;
      const originPanel = state.splitPanels.find((p) => p.id === originPanelId);
      const originPanelIndex = state.splitPanels.findIndex(
        (p) => p.id === originPanelId,
      );
      const newPanel = cloneDeep(originPanel);
      newPanel.id = basic.uuid() + new Date().getTime();
      newPanel.widthRatio = originPanel.widthRatio / 2;
      originPanel.widthRatio = newPanel.widthRatio;
      state.splitPanels.splice(originPanelIndex, 0, newPanel);
    },
    // 关闭分隔面板
    onCloseSplitPanel: (state, action) => {
      const panelId = action.payload;
      const panelIndex = state.splitPanels.findIndex((p) => p.id === panelId);
      const panel = state.splitPanels.find((p) => p.id === panelId);
      if (panelIndex > 0) {
        const leftPanel = state.splitPanels[panelIndex - 1];
        leftPanel.widthRatio = leftPanel.widthRatio + panel.widthRatio;
      } else {
        const rightPanel = state.splitPanels[panelIndex + 1];
        if (rightPanel) {
          rightPanel.widthRatio = panel.widthRatio + rightPanel.widthRatio;
        }
      }
      state.splitPanels = state.splitPanels.filter((p) => p.id !== panelId);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onCreateNew.fulfilled, () => {})
      .addCase(onCloseTab.fulfilled, () => {});
  },
});

// Action creators are generated for each case reducer function
export const {
  onSetActivePanelId,
  onSplitRight,
  onSplitLeft1,
  onInitSplitPanels,
  _onActiveTab,
  _onSwitchBoard,
  _onOpenBoard,
} = workSlice.actions;

export const onActiveTab = createAsyncThunk(
  "layout/work/onActiveTab",
  async (params: { panelId: string; tabId: string }, thunkAPI) => {
    thunkAPI.dispatch(_onActiveTab(params));
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const newFrame = {
      ...frame,
      splitPanels: workFrame.splitPanels,
      activePanelId: workFrame.activePanelId,
    };
    await $.post(
      "app/layout/saveLayout",
      pick(newFrame, layout.getLayoutConfKeys()),
    );
  },
);

export const onSwitchBoard = createAsyncThunk(
  "layout/work/onSwitchBoard",
  async (boardId: string, thunkAPI) => {
    thunkAPI.dispatch(_onSwitchBoard(boardId));
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const newFrame = {
      ...frame,
      splitPanels: workFrame.splitPanels,
      activePanelId: workFrame.activePanelId,
    };
    await $.post(
      "app/layout/saveLayout",
      pick(newFrame, layout.getLayoutConfKeys()),
    );
  },
);

export const onOpenBoard = createAsyncThunk(
  "layout/work/onOpenBoard",
  async (boardId: string, thunkAPI) => {
    thunkAPI.dispatch(_onOpenBoard(boardId));
    const { frame, workFrame } = thunkAPI.getState() as RootState;
    const newFrame = {
      ...frame,
      splitPanels: workFrame.splitPanels,
      activePanelId: workFrame.activePanelId,
    };
    await $.post(
      "app/layout/saveLayout",
      pick(newFrame, layout.getLayoutConfKeys()),
    );
  },
);

export default workSlice.reducer;

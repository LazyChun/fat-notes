/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:48:15
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:48:15
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { WinStatus } from "enums";
import { get, isNumber, keysIn, pick } from "lodash";
import { RootState } from "reducers/store";
import {
  onInitSplitPanels,
  onSetActivePanelId,
} from "reducers/frame/workSlice";
import { layout } from "utils";
import { getWindowUid } from "@/utils/windowUid";

const LAYOUT_CONF_KEYS = layout.getLayoutConfKeys();

export const maxWin = createAsyncThunk("maximize/window", async () => {
  return await $.get(`/maximizeWindow/${getWindowUid()}`);
});

export const minWin = createAsyncThunk("minimize/window", async () => {
  return await $.get(`/minimizeWindow/${getWindowUid()}`);
});

export const restoreWin = createAsyncThunk("restore/window", async () => {
  return await $.get(`/restore/${getWindowUid()}`);
});

// 同步原生窗口状态（任务栏还原/Aero Snap/双击拖拽区等原生操作后调用）
export const syncWinStatus = createAsyncThunk("sync/windowState", async () => {
  const resp = await $.get<{ maximized: boolean; minimized: boolean }>(
    `/windowState/${getWindowUid()}`,
  );
  return resp.data;
});

// 初始化布局
export const initLayout = createAsyncThunk(
  "layout/getLayout",
  async (_, thunkAPI) => {
    const resp = await $.get<FrameState.Value>("app/layout/getLayout");
    if (resp.isOk) {
      const state = resp.data;
      thunkAPI.dispatch(onInitSplitPanels(state.splitPanels || []));
      thunkAPI.dispatch(onSetActivePanelId(state.activePanelId || ""));
      return state;
    } else {
      const state = thunkAPI.getState() as RootState;
      const frame = state.frame as FrameState.Value;
      const workFrame = state.workFrame as WorkFrameState.Value;
      const newFrame = {
        ...frame,
        splitPanels: workFrame.splitPanels,
        activePanelId: workFrame.activePanelId,
      };
      await $.post("app/layout/saveLayout", pick(newFrame, LAYOUT_CONF_KEYS));
      thunkAPI.dispatch(onInitSplitPanels(workFrame.splitPanels || []));
      thunkAPI.dispatch(onSetActivePanelId(workFrame.activePanelId || ""));
      return frame;
    }
  },
);

// 保存布局配置
export const onSaveLayout = createAsyncThunk(
  "layout/saveLayout",
  async (_, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    const frame = state.frame as FrameState.Value;
    const workFrame = state.workFrame as WorkFrameState.Value;
    const newFrame = {
      ...frame,
      splitPanels: workFrame.splitPanels,
      activePanelId: workFrame.activePanelId,
    };
    return await $.post(
      "app/layout/saveLayout",
      pick(newFrame, LAYOUT_CONF_KEYS),
    );
  },
);

export const frameSlice = createSlice<
  FrameState.Value,
  SliceCaseReducers<FrameState.Value>,
  string,
  SliceSelectors<FrameState.Value>
>({
  name: "frame",
  initialState: {
    // 窗口状态
    winStatus: WinStatus.Restore,
    // 激活的主侧边栏菜单
    activityMenuKey: "files",
    // 激活的头部菜单
    activeHeaderMenuId: "",
    // 拖拽方向
    resizeDirection: "none",
    // 展示主菜单栏
    layoutShowPrimarySidebar: true,
    // 展示次菜单栏
    layoutShowSecondarySidebar: false,
    // 展示Panel
    layoutShowPanelSidebar: true,
    // 展示activityBar
    layoutShowActivityBar: true,
    // 展示statusBar
    layoutShowStatusBar: true,

    // 左布局
    layoutLeft: true,

    // panel布局
    layoutPanel: "center",

    // 是否全屏
    layoutFullScreen: false,

    // 聊天是否放大
    chatZoomedIn: false,

    // Panel是否最大化
    panelMaximized: false,

    // 布局是否已初始化
    layoutInited: false,

    // 布局size
    primarySidebarSize: 180,
    secondarySidebarSize: 320,
    panelSize: 420,
    splitPanels: [],
    menus: [
      {
        id: "tFile",
        name: "common.header.menu.file",
        sortingWeight: 100,
        items: [
          {
            name: "common.header.menu.file.newFile",
            type: "item",
            description: "Ctrl+N",
            sortingWeight: 130,
            action: "menu_const_newFile",
          },
          {
            name: "common.header.menu.file.newBook",
            type: "item",
            description: "",
            sortingWeight: 120,
            action: "menu_const_newBook",
          },
          {
            name: "common.header.menu.file.openWorkspace",
            type: "item",
            description: "",
            sortingWeight: 110,
            action: "menu_const_openWorkspace",
          },
          {
            name: "common.header.menu.newWindow",
            type: "item",
            description: "Ctrl+Shift+N",
            sortingWeight: 100,
            action: "menu_const_newWindow",
          },
          { type: "divider", sortingWeight: 90 },
          {
            name: "common.header.menu.exit",
            sortingWeight: 80,
            type: "item",
            description: "",
          },
        ],
      },
      {
        id: "tEdit",
        name: "common.header.menu.edit",
        sortingWeight: 90,
        items: [
          {
            name: "common.header.menu.find",
            sortingWeight: 100,
            type: "item",
            description: "Ctrl+F",
            action: "menu_const_find",
          },
          {
            name: "common.header.menu.books",
            sortingWeight: 90,
            type: "item",
            description: "",
            action: "menu_const_manageBooks",
          },
        ],
      },
      {
        id: "tView",
        name: "common.header.menu.view",
        sortingWeight: 80,
        items: [
          {
            name: "common.header.menu.view.unit",
            sortingWeight: 100,
            type: "item",
            action: "menu_const_showUnits",
          },
          {
            name: "common.header.menu.chat.new",
            sortingWeight: 90,
            type: "item",
            action: "menu_const_newChat",
          },
          { type: "divider", sortingWeight: 85 },
          {
            name: "common.header.menu.search.activate",
            sortingWeight: 80,
            type: "item",
            action: "menu_const_activateSearch",
          },
          {
            name: "common.header.menu.files.activate",
            sortingWeight: 70,
            type: "item",
            action: "menu_const_activateFiles",
          },
          {
            name: "common.header.menu.extension.activate",
            sortingWeight: 60,
            type: "item",
            action: "menu_const_activateExtension",
          },
          {
            name: "common.header.menu.tools.activate",
            sortingWeight: 50,
            type: "item",
            action: "menu_const_activateTools",
          },
          {
            name: "common.header.menu.asset.activate",
            sortingWeight: 40,
            type: "item",
            action: "menu_const_activateAsset",
          },
          {
            name: "common.header.menu.run.activate",
            sortingWeight: 36,
            type: "item",
            action: "menu_const_activateRun",
          },
          { type: "divider", sortingWeight: 35 },
          {
            name: "common.header.menu.ai.activate",
            sortingWeight: 33,
            type: "item",
            action: "menu_const_activateAI",
          },
          {
            name: "common.header.menu.user.activate",
            sortingWeight: 32,
            type: "item",
            action: "menu_const_activateUser",
          },
          { type: "divider", sortingWeight: 31 },
          {
            name: "common.header.menu.settings.variables",
            sortingWeight: 30,
            type: "item",
            action: "menu_const_activateSettingsVariables",
          },
          {
            name: "common.header.menu.settings.icons",
            sortingWeight: 20,
            type: "item",
            action: "menu_const_activateSettingsIcons",
          },
          { type: "divider", sortingWeight: 8 },
          {
            name: "common.header.menu.output",
            sortingWeight: 5,
            type: "item",
            action: "menu_const_activateOutput",
          },
        ],
      },
      {
        id: "tTerminal",
        name: "common.header.menu.terminal",
        sortingWeight: 75,
        items: [
          {
            name: "common.header.menu.terminal.new",
            sortingWeight: 100,
            type: "item",
            description: "Ctrl+`",
            action: "menu_const_newTerminal",
          },
          {
            name: "common.header.menu.terminal.closeAll",
            sortingWeight: 90,
            type: "item",
            action: "menu_const_closeAllTerminals",
          },
        ],
      },
      {
        id: "tHelp",
        name: "common.header.menu.help",
        sortingWeight: 70,
        items: [
          {
            name: "common.header.menu.docs",
            type: "item",
            sortingWeight: 140,
            action: "menu_const_openDocs",
          },
          { type: "divider", sortingWeight: 130 },
          {
            name: "common.header.menu.checkUpdate",
            type: "item",
            sortingWeight: 120,
            action: "menu_const_checkUpdate",
          },
          { type: "divider", sortingWeight: 110 },
          {
            name: "common.header.menu.about",
            type: "item",
            sortingWeight: 100,
            description: "",
            action: "menu_const_showAbout",
          },
        ],
      },
    ],
    activePanelTabId: "",
    activePanelId: "",
    hiddenActivityBarMenus: [],
    activityBarMenuOrder: [],
  },
  reducers: {
    maximize: (state) => {
      state.winStatus = WinStatus.Max;
    },
    restore: (state) => {
      state.winStatus = WinStatus.Restore;
    },
    minimize: (state) => {
      state.winStatus = WinStatus.Min;
    },
    // 更新菜单
    onActiveMenu: (state, action) => {
      state.activityMenuKey = action.payload;
      state.chatZoomedIn = false;
    },
    // 激活头部菜单
    onActiveHeaderMenu: (state, action) => {
      state.activeHeaderMenuId = action.payload;
    },
    // 更新窗口大小
    onResize: (state, action) => {
      state.resizeDirection = action.payload;
    },
    // 调整主Sidebar大小
    onResizePrimarySidebar: (state, action) => {
      const size = action.payload;
      if (isNumber(size) && size > 160) {
        state.primarySidebarSize = size;
      }
    },
    //调整次Sidebar大小
    onResizeSecondarySidebar: (state, action) => {
      const size = action.payload;
      if (isNumber(size) && size > 200) {
        state.secondarySidebarSize = size;
      }
    },
    // 调整Panel大小
    onResizePanel: (state, action) => {
      const size = action.payload;
      if (isNumber(size) && size > 100) {
        state.panelSize = size;
      }
    },
    // 布局展示
    onLayoutShow: (state, action) => {
      const payload = action.payload;
      const key = get(payload, "key");
      const value = get(payload, "value");
      switch (key) {
        case "primarySidebar":
          state.layoutShowPrimarySidebar = value;
          break;
        case "secondarySidebar":
          state.layoutShowSecondarySidebar = value;
          break;
        case "panel":
          state.layoutShowPanelSidebar = value;
          if (!value) {
            state.panelMaximized = false;
          }
          break;
        case "activityBar":
          state.layoutShowActivityBar = value;
          break;
        case "statusBar":
          state.layoutShowStatusBar = value;
      }
    },
    onChangeLayoutLeft: (state, action) => {
      state.layoutLeft = action.payload;
    },
    onChangePanelLayout: (state, action) => {
      state.layoutPanel = action.payload;
    },
    // 聊天放大状态
    onChatZoom: (state, action) => {
      state.chatZoomedIn = action.payload;
    },
    // Panel最大化状态
    onPanelMaximize: (state, action) => {
      state.panelMaximized = action.payload;
    },
    // 设置Panel激活的tab
    onActivePanelTab: (state, action) => {
      state.activePanelTabId = action.payload;
    },
    // 设置ActivityBar隐藏的菜单项
    onSetHiddenActivityBarMenus: (state, action) => {
      state.hiddenActivityBarMenus = action.payload || [];
    },
    // 设置ActivityBar菜单项排序
    onSetActivityBarMenuOrder: (state, action) => {
      state.activityBarMenuOrder = action.payload || [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(maxWin.fulfilled, (state, _action) => {
        state.winStatus = WinStatus.Max;
      })
      .addCase(minWin.fulfilled, (state, _action) => {
        state.winStatus = WinStatus.Min;
      })
      .addCase(restoreWin.fulfilled, (state, _action) => {
        state.winStatus = WinStatus.Restore;
      })
      .addCase(syncWinStatus.fulfilled, (state, action) => {
        if (action.payload?.maximized) {
          state.winStatus = WinStatus.Max;
        } else if (action.payload?.minimized) {
          state.winStatus = WinStatus.Min;
        } else {
          state.winStatus = WinStatus.Restore;
        }
      })
      .addCase(initLayout.fulfilled, (state, action) => {
        const confLayout = action.payload;
        keysIn(confLayout).forEach((layoutKey) => {
          const key = layoutKey as keyof FrameState.Value;
          // @ts-ignore
          state[key] = confLayout[key];
        });
        state.layoutInited = true;
      })
      .addCase(onSaveLayout.fulfilled, (_state, _action) => {});
  },
});

// Action creators are generated for each case reducer function
export const {
  maximize,
  restore,
  minimize,
  onActiveMenu,
  onActiveHeaderMenu,
  onResize,
  onLayoutShow,
  onResizePrimarySidebar,
  onResizeSecondarySidebar,
  onResizePanel,
  onChangeLayoutLeft,
  onChangePanelLayout,
  onChatZoom,
  onPanelMaximize,
  onActivePanelTab,
  onSetHiddenActivityBarMenus,
  onSetActivityBarMenuOrder,
} = frameSlice.actions;

export default frameSlice.reducer;

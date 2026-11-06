/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:46:46
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 17:47:13
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { RootState } from "reducers/store";
import { onShowUnits } from "reducers/frame/unitSlice";
import {
  onCreateTerminal,
  onCloseAllTerminals,
  onLoadDefaultCwd,
} from "reducers/frame/terminalSlice";
import {
  onLayoutShow,
  onActiveMenu,
  onActivePanelTab,
  onSetHiddenActivityBarMenus,
} from "reducers/frame/frameSlice";
import { onShowAbout } from "reducers/frame/aboutSlice";
import {
  checkForUpdates,
  restartToApplyUpdate,
} from "reducers/frame/updateSlice";
import { onOpenFind } from "reducers/frame/findSlice";
import {
  setActiveCatalogKey,
  setExpandedKeys,
  type SettingsCatalogKey,
} from "reducers/settings/systemDataSlice";
import {
  clearMessages,
  setShowHistory,
  setLoading,
} from "reducers/agent/agentSlice";
import { onChooseWorkspace } from "reducers/frame/workspaceSlice";
import {
  onCreateBook,
  onNewPending,
  onShowBookManage,
} from "reducers/book/bookSlice";
import { ActiveMenuType } from "enums";

export const onDoAction = createAsyncThunk(
  "frameAction/doAction",
  async (actionParams: { actionId: string; params?: object }, thunkAPI) => {
    const { actionId, params } = actionParams;
    if (actionId.startsWith("menu_const_")) {
      thunkAPI.dispatch(onDoMenuConstAction({ actionId, params }));
    }
  },
);

export const onDoMenuConstAction = createAsyncThunk(
  "frameAction/doMenuConstAction",
  async (actionParams: { actionId: string; params?: object }, thunkAPI) => {
    const { actionId, params } = actionParams;
    const getState = () => thunkAPI.getState() as RootState;
    const ensurePrimarySidebarVisible = () => {
      const state = getState();
      if (!state.frame.layoutShowPrimarySidebar) {
        thunkAPI.dispatch(onLayoutShow({ key: "primarySidebar", value: true }));
      }
    };
    const activateSettingsCatalog = (
      catalogKey: SettingsCatalogKey,
      parentKey: string,
    ) => {
      const state = getState();
      ensurePrimarySidebarVisible();
      thunkAPI.dispatch(onActiveMenu(ActiveMenuType.SETTINGS));
      thunkAPI.dispatch(
        setExpandedKeys(
          Array.from(
            new Set([...(state.systemData.expandedKeys || []), parentKey]),
          ),
        ),
      );
      thunkAPI.dispatch(setActiveCatalogKey(catalogKey));
    };
    const ensureActivityBarMenuVisible = async (menuKey: string) => {
      try {
        const state = getState();
        const currentHidden = state.frame.hiddenActivityBarMenus || [];
        if (!currentHidden.includes(menuKey)) {
          return;
        }
        const newHidden = currentHidden.filter((key) => key !== menuKey);
        thunkAPI.dispatch(onSetHiddenActivityBarMenus(newHidden));
        await $.post("app/layout/saveHiddenActivityBarMenus", newHidden);
      } catch (error) {
        console.error("Failed to ensure activity bar menu visible:", error);
      }
    };
    const activateFilesManage = async () => {
      await ensureActivityBarMenuVisible(ActiveMenuType.Files);
      ensurePrimarySidebarVisible();
      thunkAPI.dispatch(onActiveMenu(ActiveMenuType.Files));
    };
    switch (actionId) {
      case "menu_const_newFile":
        // 若不在文件管理器，先跳转再进入新建，保证输入框可见
        await activateFilesManage();
        thunkAPI.dispatch(onNewPending(undefined));
        break;
      case "menu_const_newBook": {
        const result = await thunkAPI.dispatch(onCreateBook());
        // 新建成功后跳转到文件管理器，展示新笔记本目录
        if (onCreateBook.fulfilled.match(result) && result.payload) {
          await activateFilesManage();
        }
        break;
      }
      case "menu_const_newWindow": {
        try {
          await $.get("/newWindow");
        } catch (error) {
          console.error("Failed to open new window:", error);
        }
        break;
      }
      case "menu_const_openWorkspace": {
        // 打开文件夹：弹出系统目录选择框，选择后切换工作区
        try {
          const result = await $.get<{ path?: string }>(`/selectFolder/master`);
          if (result.isOk && result.data?.path) {
            await thunkAPI.dispatch(onChooseWorkspace(result.data.path));
          }
        } catch (error) {
          console.error("Failed to open workspace folder:", error);
        }
        break;
      }
      case "menu_const_switchWorkspace": {
        // 从最近打开列表切换工作区
        const path = (params as { path?: string } | undefined)?.path;
        if (path) {
          await thunkAPI.dispatch(onChooseWorkspace(path));
        }
        break;
      }
      case "menu_const_showUnits":
        thunkAPI.dispatch(onShowUnits(true));
        break;
      case "menu_const_newTerminal": {
        const state = getState();
        // Make sure default cwd is fetched at least once
        if (!state.terminal.defaultCwd) {
          await thunkAPI.dispatch(onLoadDefaultCwd());
        }
        thunkAPI.dispatch(onCreateTerminal({}));
        // Ensure the bottom panel is visible so the terminal shows up
        if (!state.frame.layoutShowPanelSidebar) {
          thunkAPI.dispatch(onLayoutShow({ key: "panel", value: true }));
        }
        // Activate the terminal tab in the panel
        thunkAPI.dispatch(onActivePanelTab("__terminal"));
        break;
      }
      case "menu_const_closeAllTerminals":
        thunkAPI.dispatch(onCloseAllTerminals({}));
        break;
      case "menu_const_newChat": {
        const state = getState();
        // Ensure secondary sidebar is visible so the chat panel shows up
        if (!state.frame.layoutShowSecondarySidebar) {
          thunkAPI.dispatch(
            onLayoutShow({ key: "secondarySidebar", value: true }),
          );
        }
        // Reset chat state: clear messages, hide history list, stop loading
        thunkAPI.dispatch(setLoading(false));
        thunkAPI.dispatch(clearMessages());
        thunkAPI.dispatch(setShowHistory(false));
        break;
      }
      case "menu_const_activateSearch": {
        await ensureActivityBarMenuVisible(ActiveMenuType.Search);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.Search));
        break;
      }
      case "menu_const_activateFiles":
        await activateFilesManage();
        break;
      case "menu_const_activateExtension":
        await ensureActivityBarMenuVisible(ActiveMenuType.EXTENSION);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.EXTENSION));
        break;
      case "menu_const_activateTools":
        await ensureActivityBarMenuVisible(ActiveMenuType.TOOLS);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.TOOLS));
        break;
      case "menu_const_activateAsset":
        await ensureActivityBarMenuVisible(ActiveMenuType.ASSET);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.ASSET));
        break;
      case "menu_const_activateRun":
        await ensureActivityBarMenuVisible(ActiveMenuType.RUN);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.RUN));
        break;
      case "menu_const_activateAI":
        await ensureActivityBarMenuVisible(ActiveMenuType.AI);
        ensurePrimarySidebarVisible();
        thunkAPI.dispatch(onActiveMenu(ActiveMenuType.AI));
        break;
      case "menu_const_activateSettingsVariables":
        activateSettingsCatalog("systemData.variables", "systemData");
        break;
      case "menu_const_activateSettingsIcons":
        activateSettingsCatalog("components.icons", "components");
        break;
      case "menu_const_activateOutput": {
        const state = getState();
        // Ensure the bottom panel is visible so the output shows up
        if (!state.frame.layoutShowPanelSidebar) {
          thunkAPI.dispatch(onLayoutShow({ key: "panel", value: true }));
        }
        // Activate the output tab in the panel
        thunkAPI.dispatch(onActivePanelTab("__output"));
        break;
      }
      case "menu_const_openDocs": {
        // 语言由请求头 X-Locale 决定，后端只打开写死的文档地址
        try {
          const result = await $.post("app/system/openDocs");
          if (!result.isOk) {
            console.error("Failed to open docs:", result.message);
          }
        } catch (error) {
          console.error("Failed to open docs:", error);
        }
        break;
      }
      case "menu_const_checkUpdate": {
        const update = getState().appUpdate;
        if (update.state === "checking" || update.state === "downloading") {
          break;
        }
        if (update.state === "ready" && update.canInstall) {
          thunkAPI.dispatch(restartToApplyUpdate());
          break;
        }
        thunkAPI.dispatch(checkForUpdates());
        break;
      }
      case "menu_const_showAbout":
      case "menu_const_showHelp":
        thunkAPI.dispatch(onShowAbout(true));
        break;
      case "menu_const_find": {
        // 打开当前页面查找框；若有选中文本则作为初始关键词（对齐 VS Code）
        const selected = window.getSelection()?.toString()?.trim() || "";
        thunkAPI.dispatch(
          onOpenFind(selected ? { keyword: selected } : undefined),
        );
        break;
      }
      case "menu_const_manageBooks":
        thunkAPI.dispatch(onShowBookManage(true));
        break;
    }
  },
);

export const actionSlice = createSlice({
  name: "frameAction",
  initialState: {},
  reducers: {},
});

export default actionSlice.reducer;

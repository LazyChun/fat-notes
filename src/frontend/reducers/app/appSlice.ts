import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { get } from "lodash";

/** Extract box child block IDs from a layout block's options */
function extractBoxBlockIds(
  block: Blocksboard.BlockItem,
  blockType: string,
): string[] {
  const box = get(block, ["options", blockType, "box"]);
  if (!box || !Array.isArray(box.blocks)) return [];
  return box.blocks
    .map((w: { id?: string }) => w?.id)
    .filter((id: string | undefined): id is string => !!id);
}

/** Resolve block references: find actual block items by IDs from allBlocks */
function resolveBlocks(
  blockIds: string[],
  allBlocks: Blocksboard.BlockItem[],
): Blocksboard.BlockItem[] {
  const idSet = new Set(blockIds);
  return allBlocks.filter((w) => idSet.has(w.id));
}

/** Parse a dashboard config and extract plugin config sections */
function parseDashboard(
  appMeta: {
    id: string;
    name: string;
    description?: string;
    icon?: string;
    version?: string;
  },
  dashboard: { blocks?: Blocksboard.BlockItem[] },
): AppState.PluginConfig {
  const allBlocks: Blocksboard.BlockItem[] = dashboard?.blocks || [];

  const menus: FrameState.Menu[] = [];
  const mainPanelBlocks: Blocksboard.BlockItem[] = [];
  const primarySidebarBlocks: Blocksboard.BlockItem[] = [];
  const statusBarBlocks: Blocksboard.BlockItem[] = [];
  const secondaryPanelBlocks: Blocksboard.BlockItem[] = [];

  for (const block of allBlocks) {
    switch (block.type) {
      case "menuBar": {
        const customMenus = get(block, [
          "properties",
          "menuBar",
          "customMenus",
        ]);
        if (Array.isArray(customMenus)) {
          menus.push(...customMenus);
        }
        break;
      }
      case "mainPanel": {
        const ids = extractBoxBlockIds(block, "mainPanel");
        mainPanelBlocks.push(...resolveBlocks(ids, allBlocks));
        break;
      }
      case "primarySidebar": {
        const ids = extractBoxBlockIds(block, "primarySidebar");
        primarySidebarBlocks.push(...resolveBlocks(ids, allBlocks));
        break;
      }
      case "statusBar": {
        const ids = extractBoxBlockIds(block, "statusBar");
        statusBarBlocks.push(...resolveBlocks(ids, allBlocks));
        break;
      }
      case "secondaryPanel": {
        const ids = extractBoxBlockIds(block, "secondaryPanel");
        secondaryPanelBlocks.push(...resolveBlocks(ids, allBlocks));
        break;
      }
    }
  }

  return {
    id: appMeta.id,
    name: appMeta.name || "",
    description: appMeta.description,
    icon: appMeta.icon,
    version: appMeta.version,
    active: true,
    menus,
    mainPanelBlocks,
    primarySidebarBlocks,
    statusBarBlocks,
    secondaryPanelBlocks,
    allBlocks,
  };
}

interface ActiveAppResponse {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  version?: string;
  active: boolean;
  dashboard: { blocks?: Blocksboard.BlockItem[] };
}

// Load active apps from backend
export const loadActiveApps = createAsyncThunk(
  "app/loadActiveApps",
  async () => {
    const resp = await $.get<ActiveAppResponse[]>(
      "app/extension/listActiveApps",
    );
    if (resp.isOk && Array.isArray(resp.data)) {
      return resp.data.map((app) =>
        parseDashboard(
          {
            id: app.id,
            name: app.name,
            description: app.description,
            icon: app.icon,
            version: app.version,
          },
          app.dashboard || {},
        ),
      );
    }
    return [];
  },
);

// Load a single plugin by ID
export const loadSinglePlugin = createAsyncThunk(
  "app/loadSinglePlugin",
  async (pluginId: string) => {
    const resp = await $.get<ActiveAppResponse>(
      `app/extension/getActiveApp/${pluginId}`,
    );
    if (resp.isOk && resp.data) {
      return parseDashboard(
        {
          id: resp.data.id,
          name: resp.data.name,
          description: resp.data.description,
          icon: resp.data.icon,
          version: resp.data.version,
        },
        resp.data.dashboard || {},
      );
    }
    return null;
  },
);

export const appSlice = createSlice<
  AppState.Value,
  SliceCaseReducers<AppState.Value>,
  string,
  SliceSelectors<AppState.Value>
>({
  name: "app",
  initialState: {
    loading: false,
    activeApps: [],
  },
  reducers: {
    setActiveApps: (state, action) => {
      state.activeApps = action.payload;
    },
    unloadPlugin: (state, action: { payload: string }) => {
      state.activeApps = state.activeApps.filter(
        (app) => app.id !== action.payload,
      );
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadActiveApps.pending, (state) => {
        state.loading = true;
      })
      .addCase(loadActiveApps.fulfilled, (state, action) => {
        state.loading = false;
        state.activeApps = action.payload;
      })
      .addCase(loadActiveApps.rejected, (state) => {
        state.loading = false;
      })
      .addCase(loadSinglePlugin.fulfilled, (state, action) => {
        if (action.payload) {
          // Remove existing plugin with same ID if any
          state.activeApps = state.activeApps.filter(
            (app) => app.id !== action.payload!.id,
          );
          // Add the newly loaded plugin
          state.activeApps.push(action.payload);
        }
      });
  },
});

export const { setActiveApps, unloadPlugin } = appSlice.actions;
export default appSlice.reducer;

/*
 * Redux slice for bespoke plugins.
 *
 * Bespoke plugins are Module-Federation bundles contributed by the user or
 * downloaded from the plugin marketplace. This slice mirrors the list of
 * *active* plugins known to the frontend, and is driven by the backend
 * endpoint `app/bespokePlugin/listActiveBespokePlugins`.
 *
 * The actual MF load/unload is handled by `pluginLoader` — the slice only
 * tracks metadata so UI pieces can observe whether their slot has any
 * contributions (no contributions ⇒ render the built-in default).
 */
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import requests from "@/utils/requests";
import {
  loadPlugin,
  syncPlugins,
  unloadPlugin,
  type ActiveBespokePlugin,
} from "@/pluginSdk/pluginLoader";
import { markPluginsSynced, setPluginReloading } from "@/pluginSdk/registry";

export interface BespokePluginState {
  loading: boolean;
  plugins: ActiveBespokePlugin[];
  /** ids currently being loaded/unloaded via MF runtime */
  pending: string[];
  /** monotonically-increasing counter bumped whenever contributions change */
  rev: number;
  /** last-seen mtime version per dev-mode plugin; 0 for unobserved */
  lastDevVersion: Record<string, number>;
  error: string | null;
}

const initialState: BespokePluginState = {
  loading: false,
  plugins: [],
  pending: [],
  rev: 0,
  lastDevVersion: {},
  error: null,
};

/** Load the list of active bespoke plugins and mount them via MF runtime. */
export const loadActiveBespokePlugins = createAsyncThunk(
  "bespokePlugin/loadActive",
  async () => {
    try {
      const resp = await requests.get<ActiveBespokePlugin[]>(
        "app/bespokePlugin/listActiveBespokePlugins",
      );
      if (!resp.isOk || !Array.isArray(resp.data)) {
        return [] as ActiveBespokePlugin[];
      }
      await syncPlugins(resp.data);
      return resp.data;
    } finally {
      markPluginsSynced();
    }
  },
);

/** Refresh a single plugin (e.g. after rebuild or toggle). */
export const refreshBespokePlugin = createAsyncThunk(
  "bespokePlugin/refreshOne",
  async (pluginId: string) => {
    setPluginReloading(pluginId, true);
    try {
      // eslint-disable-next-line no-console
      console.log(`[fatNotes] refreshBespokePlugin start: ${pluginId}`);
      // Unload first so that when we re-register the MF remote with a new
      // cache-busted entryUrl, no stale module factories are reused.
      await unloadPlugin(pluginId);
      // Use the listing-shaped endpoint so we get the full ActiveBespokePlugin
      // (including a fresh `entryUrl` with an updated `?t=<version>` refresh key
      // that reflects both dist AND backend file changes in dev mode).
      const resp = await requests.get<ActiveBespokePlugin>(
        `app/bespokePlugin/getActiveBespokePlugin/${pluginId}`,
      );
      if (!resp.isOk || !resp.data) {
        // eslint-disable-next-line no-console
        console.warn(
          `[fatNotes] refreshBespokePlugin: no payload for ${pluginId}`,
          resp,
        );
        return null;
      }
      // eslint-disable-next-line no-console
      console.log(
        `[fatNotes] refreshBespokePlugin got entryUrl: ${resp.data.entryUrl}`,
      );
      if (resp.data.active) {
        // 一次性构建（npm run build）的 emit 非原子：轮询可能在 chunk 写到一半时
        // 触发刷新，首次加载会因文件尚未写完而失败。短暂延迟重试，避免插件
        // 停留在已卸载状态（图表直接消失）。
        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          try {
            await loadPlugin(resp.data);
            break;
          } catch (e) {
            if (attempt >= maxAttempts) throw e;
            // eslint-disable-next-line no-console
            console.warn(
              `[fatNotes] refreshBespokePlugin load attempt ${attempt} failed, retrying in 1s...`,
              e,
            );
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
      return resp.data;
    } finally {
      setPluginReloading(pluginId, false);
    }
  },
);

/** Toggle active state: persists to backend then re-loads. */
export const toggleBespokePluginActive = createAsyncThunk(
  "bespokePlugin/toggleActive",
  async (args: { pluginId: string; active: boolean }, { dispatch }) => {
    const { pluginId, active } = args;
    const resp = await requests.post<ActiveBespokePlugin>(
      `app/bespokePlugin/toggleBespokePluginActive`,
      { pluginId, active },
    );
    if (!resp.isOk) throw new Error(resp.message || "toggle failed");
    // Reload the list so loader state stays in sync.
    await dispatch(loadActiveBespokePlugins());
    return resp.data;
  },
);

/**
 * Poll every dev-mode plugin's remoteEntry.js mtime. When a change is
 * detected vs. the last-observed value, trigger a refresh so the host
 * unloads + reloads the plugin from the dev directory.
 */
export const pollDevPluginVersions = createAsyncThunk(
  "bespokePlugin/pollDevVersions",
  async (_: void, { getState, dispatch }) => {
    const state = getState() as {
      bespokePlugin: BespokePluginState;
    };
    const plugins = state.bespokePlugin.plugins.filter(
      (p) => (p.devMode || p.dev) === true,
    );
    if (plugins.length === 0) return {} as Record<string, number>;
    const lastMap = state.bespokePlugin.lastDevVersion || {};
    const updates: Record<string, number> = {};
    await Promise.all(
      plugins.map(async (p) => {
        try {
          const resp = await requests.get<{ version?: number }>(
            `app/bespokePlugin/getDevPluginVersion/${p.id}`,
          );
          if (!resp.isOk || !resp.data) return;
          const version = Number(resp.data.version || 0);
          // version=0 意味着 dist 正被一次性构建清空（webpack output.clean）。
          // 若把基线毒化为 0，构建完成后 prev>0 不成立、刷新永远不会触发，
          // 这次构建的更改就不会生效。跳过记录、保持旧基线，等构建完成后
          // 版本号恢复（必然不同于旧基线）再触发刷新。
          if (version <= 0) return;
          const prev = Number(lastMap[p.id] || 0);
          updates[p.id] = version;
          // Only trigger refresh when a previous observation exists and it changed.
          if (prev > 0 && version > 0 && version !== prev) {
            // eslint-disable-next-line no-console
            console.log(
              `[fatNotes] dev plugin ${p.id} version changed: ${prev} -> ${version}, dispatching refresh`,
            );
            void dispatch(refreshBespokePlugin(p.id));
          }
        } catch {
          /* ignore transient errors */
        }
      }),
    );
    return updates;
  },
);

export const bespokePluginSlice = createSlice({
  name: "bespokePlugin",
  initialState,
  reducers: {
    /** Bumped by PluginSlot subscribers to force re-render on registry change. */
    touchRegistry: (state) => {
      state.rev += 1;
    },
    markPending: (state, action: PayloadAction<string>) => {
      if (!state.pending.includes(action.payload)) {
        state.pending.push(action.payload);
      }
    },
    clearPending: (state, action: PayloadAction<string>) => {
      state.pending = state.pending.filter((id) => id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadActiveBespokePlugins.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadActiveBespokePlugins.fulfilled, (state, action) => {
        state.loading = false;
        state.plugins = action.payload;
        state.rev += 1;
      })
      .addCase(loadActiveBespokePlugins.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "load failed";
      })
      .addCase(refreshBespokePlugin.fulfilled, (state, action) => {
        if (!action.payload) return;
        const idx = state.plugins.findIndex((p) => p.id === action.payload!.id);
        if (idx >= 0) state.plugins[idx] = action.payload;
        else state.plugins.push(action.payload);
        state.rev += 1;
      })
      .addCase(pollDevPluginVersions.fulfilled, (state, action) => {
        const updates = action.payload || {};
        for (const id of Object.keys(updates)) {
          state.lastDevVersion[id] = updates[id];
        }
        // Drop stale entries for plugins no longer in dev mode / removed.
        const activeIds = new Set(
          state.plugins
            .filter((p) => (p.devMode || p.dev) === true)
            .map((p) => p.id),
        );
        for (const id of Object.keys(state.lastDevVersion)) {
          if (!activeIds.has(id)) delete state.lastDevVersion[id];
        }
      });
  },
});

export const { touchRegistry, markPending, clearPending } =
  bespokePluginSlice.actions;
export default bespokePluginSlice.reducer;

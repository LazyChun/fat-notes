/*
 * Output panel slice.
 *
 * Keeps a ring-buffered log stream per "channel". A channel represents a
 * distinct log source: the host application itself (captured via a global
 * console patch) or a single bespoke plugin's backend process (captured in
 * pluginBackendService.py and pushed over the /app/msg WebSocket).
 *
 * The Output panel in the bottom panel lets the user pick a channel and
 * see its recent entries, with log-level filtering and a free-text filter
 * just like VSCode's OUTPUT view.
 */
import {
  createSlice,
  PayloadAction,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";

export type OutputLogLevel = "trace" | "debug" | "info" | "warning" | "error";

/** Identifier of the built-in host channel (console logs). */
export const HOST_OUTPUT_CHANNEL_ID = "__host";

export interface OutputLogEntry {
  /** Monotonically increasing id assigned by the producer (or client fallback). */
  id: number;
  /** Epoch milliseconds at which the log was produced. */
  timestamp: number;
  level: OutputLogLevel;
  /** Free-form source label, e.g. "stdout", "stderr", "console.log". */
  source: string;
  message: string;
}

export interface OutputChannel {
  id: string;
  /** Display name shown in the channel dropdown. */
  name: string;
  /**
   * "host"    — host/plugin frontend console logs.
   * "plugin"  — a bespoke plugin's backend process (stdout / stderr).
   */
  kind: "host" | "plugin";
  /** Plugin id when kind === "plugin"; undefined otherwise. */
  pluginId?: string;
  entries: OutputLogEntry[];
}

export interface OutputState {
  channels: Record<string, OutputChannel>;
  /** Insertion order for the dropdown list. */
  channelOrder: string[];
  activeChannelId: string;
  /** Minimum level that should be displayed. Entries below are hidden in UI. */
  minLevel: OutputLogLevel;
  /** Plain-text filter applied to the message field. */
  filter: string;
}

/** Hard cap on entries kept per channel to bound memory usage. */
const MAX_ENTRIES_PER_CHANNEL = 2000;

let _fallbackIdSeq = 0;
const nextFallbackId = () => {
  _fallbackIdSeq += 1;
  return -_fallbackIdSeq; // negative so it never collides with backend ids
};

const createChannel = (
  id: string,
  name: string,
  kind: OutputChannel["kind"],
  pluginId?: string,
): OutputChannel => ({ id, name, kind, pluginId, entries: [] });

const initialState: OutputState = {
  channels: {
    [HOST_OUTPUT_CHANNEL_ID]: createChannel(
      HOST_OUTPUT_CHANNEL_ID,
      "Application",
      "host",
    ),
  },
  channelOrder: [HOST_OUTPUT_CHANNEL_ID],
  activeChannelId: HOST_OUTPUT_CHANNEL_ID,
  minLevel: "info",
  filter: "",
};

interface AppendEntryPayload {
  channelId: string;
  channelName?: string;
  kind?: OutputChannel["kind"];
  pluginId?: string;
  entry: Omit<OutputLogEntry, "id" | "timestamp"> &
    Partial<Pick<OutputLogEntry, "id" | "timestamp">>;
}

interface EnsurePluginChannelPayload {
  pluginId: string;
  name: string;
}

export const outputSlice = createSlice<
  OutputState,
  SliceCaseReducers<OutputState>,
  string,
  SliceSelectors<OutputState>
>({
  name: "output",
  initialState,
  reducers: {
    onAppendOutputEntry: (state, action: PayloadAction<AppendEntryPayload>) => {
      const { channelId, channelName, kind, pluginId, entry } = action.payload;
      let channel = state.channels[channelId];
      if (!channel) {
        channel = createChannel(
          channelId,
          channelName || channelId,
          kind || (pluginId ? "plugin" : "host"),
          pluginId,
        );
        state.channels[channelId] = channel;
        state.channelOrder.push(channelId);
      } else if (channelName && channel.name !== channelName) {
        channel.name = channelName;
      }
      const full: OutputLogEntry = {
        id: entry.id ?? nextFallbackId(),
        timestamp: entry.timestamp ?? Date.now(),
        level: entry.level,
        source: entry.source,
        message: entry.message,
      };
      channel.entries.push(full);
      if (channel.entries.length > MAX_ENTRIES_PER_CHANNEL) {
        channel.entries.splice(
          0,
          channel.entries.length - MAX_ENTRIES_PER_CHANNEL,
        );
      }
    },
    onEnsurePluginChannel: (
      state,
      action: PayloadAction<EnsurePluginChannelPayload>,
    ) => {
      const { pluginId, name } = action.payload;
      const channelId = `plugin:${pluginId}`;
      const existing = state.channels[channelId];
      if (!existing) {
        state.channels[channelId] = createChannel(
          channelId,
          name,
          "plugin",
          pluginId,
        );
        state.channelOrder.push(channelId);
      } else if (name && existing.name !== name) {
        existing.name = name;
      }
    },
    onRemovePluginChannel: (state, action: PayloadAction<string>) => {
      const channelId = `plugin:${action.payload}`;
      if (state.channels[channelId]) {
        delete state.channels[channelId];
        state.channelOrder = state.channelOrder.filter(
          (id) => id !== channelId,
        );
        if (state.activeChannelId === channelId) {
          state.activeChannelId = HOST_OUTPUT_CHANNEL_ID;
        }
      }
    },
    onSetActiveOutputChannel: (state, action: PayloadAction<string>) => {
      if (state.channels[action.payload]) {
        state.activeChannelId = action.payload;
      }
    },
    onClearOutputChannel: (state, action: PayloadAction<string>) => {
      const channel = state.channels[action.payload];
      if (channel) {
        channel.entries = [];
      }
    },
    onSetOutputFilter: (state, action: PayloadAction<string>) => {
      state.filter = action.payload;
    },
    onSetOutputLevel: (state, action: PayloadAction<OutputLogLevel>) => {
      state.minLevel = action.payload;
    },
  },
});

export const {
  onAppendOutputEntry,
  onEnsurePluginChannel,
  onRemovePluginChannel,
  onSetActiveOutputChannel,
  onClearOutputChannel,
  onSetOutputFilter,
  onSetOutputLevel,
} = outputSlice.actions;

export default outputSlice.reducer;

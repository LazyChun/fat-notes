/*
 * Terminal sessions slice. Manages multiple terminal tabs in the bottom panel.
 */
import {
  createSlice,
  createAsyncThunk,
  PayloadAction,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { basic } from "utils";

export interface TerminalSession {
  id: string;
  name: string;
  cwd: string;
  // shell label shown in the tab list, e.g. "powershell"
  shell: string;
  // Sessions in the same groupId are rendered side-by-side (split view).
  groupId: string;
}

export interface TerminalState {
  sessions: TerminalSession[];
  activeSessionId: string;
  defaultCwd: string;
}

const initialState: TerminalState = {
  sessions: [],
  activeSessionId: "",
  defaultCwd: "",
};

// Load default cwd from backend
export const onLoadDefaultCwd = createAsyncThunk(
  "terminal/loadDefaultCwd",
  async (_: void) => {
    const resp = await $.get<{ cwd: string }>("app/terminal/getDefaultCwd");
    if (resp.isOk) {
      return resp.data?.cwd || "";
    }
    return "";
  },
);

const detectShell = (): string => {
  if (typeof navigator !== "undefined") {
    const ua = navigator.userAgent || "";
    if (/Windows/i.test(ua)) return "powershell";
    if (/Mac/i.test(ua)) return "zsh";
  }
  return "bash";
};

export const terminalSlice = createSlice<
  TerminalState,
  SliceCaseReducers<TerminalState>,
  string,
  SliceSelectors<TerminalState>
>({
  name: "terminal",
  initialState,
  reducers: {
    // Create a new terminal session and activate it.
    onCreateTerminal: (
      state,
      action: PayloadAction<{ cwd?: string } | undefined>,
    ) => {
      const cwd = action.payload?.cwd || state.defaultCwd || "";
      const shell = detectShell();
      const session: TerminalSession = {
        id: basic.uuid(),
        name: shell,
        cwd,
        shell,
        groupId: basic.uuid(),
      };
      state.sessions.push(session);
      state.activeSessionId = session.id;
    },
    // Split: create a new session within the same group as the source session
    // (defaulting to the active session). Split sessions are rendered
    // side-by-side in the main area via a Splitter.
    onSplitTerminal: (
      state,
      action: PayloadAction<{ sessionId?: string; cwd?: string } | undefined>,
    ) => {
      const payload = action.payload || {};
      const sourceId = payload.sessionId || state.activeSessionId;
      const source = state.sessions.find((s) => s.id === sourceId);
      const groupId = source ? source.groupId : basic.uuid();
      const cwd = payload.cwd || source?.cwd || state.defaultCwd || "";
      const shell = detectShell();
      const session: TerminalSession = {
        id: basic.uuid(),
        name: shell,
        cwd,
        shell,
        groupId,
      };
      const idx = state.sessions.findIndex((s) => s.id === sourceId);
      if (idx >= 0) {
        state.sessions.splice(idx + 1, 0, session);
      } else {
        state.sessions.push(session);
      }
      state.activeSessionId = session.id;
    },
    // Close a terminal session by basic.
    onCloseTerminal: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      const idx = state.sessions.findIndex((s) => s.id === id);
      if (idx < 0) return;
      state.sessions.splice(idx, 1);
      if (state.activeSessionId === id) {
        const next =
          state.sessions[idx] || state.sessions[idx - 1] || state.sessions[0];
        state.activeSessionId = next ? next.id : "";
      }
    },
    // Activate a terminal tab.
    onActivateTerminal: (state, action: PayloadAction<string>) => {
      state.activeSessionId = action.payload;
    },
    // Update the current working directory of a session (used after `cd`).
    onUpdateTerminalCwd: (
      state,
      action: PayloadAction<{ id: string; cwd: string }>,
    ) => {
      const { id, cwd } = action.payload;
      const session = state.sessions.find((s) => s.id === id);
      if (session) {
        session.cwd = cwd;
      }
    },
    // Close all terminals.
    onCloseAllTerminals: (state) => {
      state.sessions = [];
      state.activeSessionId = "";
    },
  },
  extraReducers: (builder) => {
    builder.addCase(onLoadDefaultCwd.fulfilled, (state, action) => {
      state.defaultCwd = action.payload || "";
    });
  },
});

export const {
  onCreateTerminal,
  onSplitTerminal,
  onCloseTerminal,
  onActivateTerminal,
  onUpdateTerminalCwd,
  onCloseAllTerminals,
} = terminalSlice.actions;

export default terminalSlice.reducer;

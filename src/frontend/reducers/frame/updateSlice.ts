import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export type AppUpdateStateName =
  | "idle"
  | "checking"
  | "downloading"
  | "ready"
  | "uptodate"
  | "error";

export interface AppUpdateInfo {
  state: AppUpdateStateName;
  currentVersion: string;
  version: string;
  progress: number;
  message: string;
  canInstall: boolean;
}

export interface AppUpdateSliceState extends AppUpdateInfo {
  // 只有用户点过「检查更新」才提示“已是最新 / 失败”，避免启动轮询误报
  userInitiated: boolean;
}

const emptyInfo = (): AppUpdateInfo => ({
  state: "idle",
  currentVersion: "",
  version: "",
  progress: 0,
  message: "",
  canInstall: false,
});

const applyInfo = (state: AppUpdateSliceState, info: AppUpdateInfo) => {
  state.state = info.state || "idle";
  state.currentVersion = info.currentVersion || "";
  state.version = info.version || "";
  state.progress = info.progress || 0;
  state.message = info.message || "";
  state.canInstall = !!info.canInstall;
};

export const describeUpdateMenu = (update: AppUpdateSliceState) => {
  if (update.state === "checking") {
    return {
      labelKey: "common.header.menu.checkingUpdate",
      disabled: true,
      extra: "",
    };
  }
  if (update.state === "downloading") {
    return {
      labelKey: "common.header.menu.downloadingUpdate",
      disabled: true,
      extra: update.progress > 0 ? `${update.progress}%` : "",
    };
  }
  if (update.state === "ready" && update.canInstall) {
    return {
      labelKey: "common.header.menu.restartToUpdate",
      disabled: false,
      extra: "",
    };
  }
  return {
    labelKey: "common.header.menu.checkUpdate",
    disabled: false,
    extra: "",
  };
};

export const fetchUpdateStatus = createAsyncThunk(
  "appUpdate/status",
  async () => {
    const resp = await $.get<AppUpdateInfo>("app/system/update/status");
    if (!resp.isOk || !resp.data) {
      throw new Error(resp.message || "status failed");
    }
    return resp.data;
  },
);

export const checkForUpdates = createAsyncThunk("appUpdate/check", async () => {
  const resp = await $.post<AppUpdateInfo>("app/system/update/check");
  if (!resp.isOk || !resp.data) {
    throw new Error(resp.message || "check_failed");
  }
  return resp.data;
});

export const restartToApplyUpdate = createAsyncThunk(
  "appUpdate/restart",
  async () => {
    // 重启会替换进程，响应可能回不来
    await $.get<void>("/restartApplication").catch((): void => undefined);
  },
);

const updateSlice = createSlice({
  name: "appUpdate",
  initialState: {
    ...emptyInfo(),
    userInitiated: false,
  } as AppUpdateSliceState,
  reducers: {
    ackUpdateNotice(state) {
      state.userInitiated = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUpdateStatus.fulfilled, (state, action) => {
        const next = action.payload;
        // 检查请求还没落到服务端时，轮询可能先读到 idle，不要把“正在检查”盖掉
        if (
          state.userInitiated &&
          (state.state === "checking" || state.state === "downloading") &&
          next.state === "idle"
        ) {
          return;
        }
        applyInfo(state, next);
      })
      .addCase(checkForUpdates.pending, (state) => {
        state.userInitiated = true;
        state.state = "checking";
        state.progress = 0;
        state.message = "";
        state.version = "";
      })
      .addCase(checkForUpdates.fulfilled, (state, action) => {
        state.userInitiated = true;
        applyInfo(state, action.payload);
      })
      .addCase(checkForUpdates.rejected, (state, action) => {
        state.userInitiated = true;
        state.state = "error";
        state.progress = 0;
        state.message = action.error.message || "check_failed";
      });
  },
});

export const { ackUpdateNotice } = updateSlice.actions;
export default updateSlice.reducer;

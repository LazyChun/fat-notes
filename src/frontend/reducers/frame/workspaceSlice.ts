/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:36:30
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 18:14:23
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { Modal } from "antd";
import { RootState } from "reducers/store";

// 工作区信息
interface WorkspaceInfo {
  folder: string;
  recents: string[];
}

interface WorkspaceState extends WorkspaceInfo {
  loaded: boolean;
}

const initialState: WorkspaceState = {
  folder: "",
  recents: [],
  loaded: false,
};

// 获取当前工作区与最近打开列表
export const onFetchWorkspace = createAsyncThunk(
  "workspace/fetch",
  async () => {
    const resp = await $.get<WorkspaceInfo>("app/system/workspace");
    return resp.data || { folder: "", recents: [] };
  },
);

// 切换工作区（成功后提示重启应用生效）
export const onSwitchWorkspace = createAsyncThunk<
  void,
  string,
  { state: RootState }
>("workspace/switch", async (path, thunkAPI) => {
  const resp = await $.post<{ folder: string; switched: boolean }>(
    "app/system/switchWorkspace",
    { path },
  );
  const isCn = (thunkAPI.getState().settings.locale || "zh_CN") === "zh_CN";
  if (!resp.isOk) {
    Modal.error({
      title: isCn ? "切换工作区失败" : "Failed to Switch Workspace",
      content: resp.message || path,
    });
    return;
  }
  if (!resp.data?.switched) {
    return;
  }
  Modal.confirm({
    title: isCn ? "切换工作区" : "Switch Workspace",
    content: isCn
      ? `已切换到 ${path}，重启应用后生效。是否立即重启？`
      : `Switched to ${path}. Restart the app to apply. Restart now?`,
    okText: isCn ? "立即重启" : "Restart Now",
    cancelText: isCn ? "稍后" : "Later",
    onOk: () => {
      // 重启会替换进程，请求响应可能不会返回，忽略异常即可
      $.get<void>("/restartApplication").catch((): void => undefined);
    },
  });
});

const workspaceSlice = createSlice({
  name: "workspace",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(onFetchWorkspace.fulfilled, (state, action) => {
      state.folder = action.payload.folder;
      state.recents = action.payload.recents || [];
      state.loaded = true;
    });
  },
});

export default workspaceSlice.reducer;

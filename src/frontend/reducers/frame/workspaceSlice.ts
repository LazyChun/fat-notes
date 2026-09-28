/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:36:30
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 18:14:23
 */
import React from "react";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { Input, Modal } from "antd";
import { RootState } from "reducers/store";

const DEFAULT_BOOK_NAME = "myBook";

const workspaceText = (
  id: string,
  fallback: string,
  values?: Record<string, string | number>,
) => {
  try {
    const translated = window.i18n?.text(id, values);
    if (translated && translated !== id && translated !== "i18n error") {
      return translated;
    }
  } catch (error) {
    console.error("workspace i18n failed:", error);
  }
  if (!values) {
    return fallback;
  }
  return fallback.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] === undefined ? "" : String(values[key]),
  );
};

// 工作区还没有书籍时，询问默认书籍名。取消返回 null，留空按 myBook 处理。
const promptDefaultBookName = (): Promise<string | null> => {
  return new Promise((resolve) => {
    let name = DEFAULT_BOOK_NAME;
    Modal.confirm({
      title: workspaceText("common.workspace.create.title", "新建工作区"),
      content: React.createElement(
        "div",
        null,
        React.createElement(
          "div",
          { style: { marginBottom: 8 } },
          workspaceText(
            "common.workspace.create.bookName.hint",
            "将在所选文件夹中创建这本书。留空则使用 myBook。",
          ),
        ),
        React.createElement(Input, {
          defaultValue: DEFAULT_BOOK_NAME,
          placeholder: DEFAULT_BOOK_NAME,
          onChange: (event) => {
            name = event.target.value;
          },
        }),
      ),
      okText: workspaceText("common.ok", "确定"),
      cancelText: workspaceText("common.cancel", "取消"),
      onOk: () => resolve(name.trim()),
      onCancel: () => resolve(null),
    });
  });
};

// 工作区信息
interface WorkspaceInfo {
  folder: string;
  recents: string[];
  bookName?: string;
}

interface WorkspaceInspect {
  hasBook: boolean;
  bookName: string;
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
  { path: string; bookName?: string }
>("workspace/switch", async ({ path, bookName }) => {
  const payload: { path: string; bookName?: string } = { path };
  if (bookName !== undefined) {
    payload.bookName = bookName;
  }
  const resp = await $.post<{
    folder: string;
    switched: boolean;
    bookName?: string;
  }>("app/system/switchWorkspace", payload);
  if (!resp.isOk) {
    Modal.error({
      title: workspaceText(
        "common.workspace.switch.failed",
        "切换工作区失败",
      ),
      content: resp.message || path,
    });
    return;
  }
  if (!resp.data?.switched) {
    return;
  }
  const book = resp.data.bookName || bookName || DEFAULT_BOOK_NAME;
  Modal.confirm({
    title: workspaceText("common.workspace.switch.title", "切换工作区"),
    content: workspaceText(
      "common.workspace.switch.content",
      "已切换到 {path}，默认书籍为 {book}。重启应用后生效。是否立即重启？",
      { path, book },
    ),
    okText: workspaceText("common.workspace.switch.now", "立即重启"),
    cancelText: workspaceText("common.workspace.switch.later", "稍后"),
    onOk: () => {
      // 重启会替换进程，请求响应可能不会返回，忽略异常即可
      $.get<void>("/restartApplication").catch((): void => undefined);
    },
  });
});

// 选择文件夹作为工作区。目录里还没有书籍时先询问书名，再切换。
export const onChooseWorkspace = createAsyncThunk<
  void,
  string,
  { state: RootState }
>("workspace/choose", async (path, thunkAPI) => {
  const inspected = await $.post<WorkspaceInspect>(
    "app/system/inspectWorkspace",
    { path },
  );
  if (!inspected.isOk) {
    Modal.error({
      title: workspaceText(
        "common.workspace.switch.failed",
        "切换工作区失败",
      ),
      content: inspected.message || path,
    });
    return;
  }
  let bookName: string | undefined;
  if (!inspected.data?.hasBook) {
    const named = await promptDefaultBookName();
    if (named === null) {
      return;
    }
    bookName = named;
  }
  await thunkAPI.dispatch(onSwitchWorkspace({ path, bookName }));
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

/*
 * @Author: lazychun
 * @Date: 2026-09-14 22:50:30
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 22:51:05
 */
import React from "react";
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { Input, Modal } from "antd";
import { book, basic, layout } from "utils";

import { RootState } from "reducers/store";
import { cloneDeep, get, head, isEmpty, pick } from "lodash";
import {
  onCloseBoards,
  onInitSplitPanels,
  onSetActivePanelId,
} from "reducers/frame/workSlice";
import {
  onClearBoards,
  onForgetBoards,
  onRenameBoard,
} from "reducers/board/boardSlice";

// 加载目录和目录配置
export const onLoadCatalogs = createAsyncThunk(
  "/book/catalogs/load",
  async (_: { noLoading: boolean; skipAutoScroll?: boolean }, thunkAPI) => {
    const { book } = thunkAPI.getState() as RootState;
    // 加载配置
    const confResp = await $.post<BookState.Value>("app/book/catalogsConf", {});
    let conf = pick(book, [
      "activeCatalog",
      "expandedCatalogs",
      "filesDirectoryExpandedKeys",
    ]);
    if (confResp.isOk) {
      conf = confResp.data;
    }
    // 加载目录列表
    const resp = await $.post<Book.PageInfo[]>(
      "app/book/currentBook/pagInfos",
      {},
    );

    if (resp.isOk) {
      const pageInfos = resp.data;
      return { pageInfos, conf };
    }
    return { pageInfos: [], conf };
  },
);

// 移动目录
export const onMoveCatalog = createAsyncThunk(
  "/book/catalog/move",
  async (params: Book.CatalogMoveInfo, thunkAPI) => {
    const { book } = thunkAPI.getState() as RootState;
    const resp = await $.post<Book.PageInfo[]>("app/book/moveCatalog", params);
    if (resp.isOk) {
      const pageInfos = resp.data;
      return pageInfos;
    }
    return book.pageInfos;
  },
);

// 保存目录配置
export const onSaveCatalogsConf = createAsyncThunk(
  "/book/catalogsConf/save",
  async (params: { activeCatalog: string } | undefined, thunkAPI) => {
    const { book } = thunkAPI.getState() as RootState;
    const activeCatalog = params.activeCatalog;
    const resp = await $.post("app/book/editCatalogsConf", {
      ...pick(book, ["filesDirectoryExpandedKeys", "expandedCatalogs"]),
      activeCatalog: activeCatalog || book.activeCatalog,
    });
    if (resp.isOk) {
      return true;
    }
    return false;
  },
);

// 创建文件
export const onCreateFile = createAsyncThunk(
  "/book/createFile",
  async (
    params: { name: string; parentId?: string; currentId?: string },
    thunkAPI,
  ) => {
    const name = params.name;
    const parentId = params.parentId;
    const currentId = params.currentId;

    const { book, workFrame, frame } = thunkAPI.getState() as RootState;

    let activeCatalog = book.activeCatalog;
    if (parentId) {
      activeCatalog = parentId;
    } else if (currentId) {
      activeCatalog = currentId;
    }
    const pageInfos = book.pageInfos;

    if (!name) {
      return {
        pageInfos: pageInfos.filter((item) => item.id !== "new"),
        createdId: "",
      };
    }
    const activeCatalogItem = pageInfos.find(
      (item) => item.id === activeCatalog,
    );

    const resp = await $.post<Blocksboard.Item>(`app/board/createBoard/`, {
      name,
      type: "dashboard",
      parentId: parentId || activeCatalogItem?.parentId || null,
      activeCatalog: activeCatalog || "",
    });

    if (resp.isOk) {
      // 新建文件id
      const newBoardId = resp.data.id;
      const newPage: WorkFrameState.Page = {
        id: basic.uuid(),
        boardId: newBoardId,
      };
      const panels = workFrame.splitPanels;
      if (isEmpty(panels)) {
        const newPanel: WorkFrameState.SplitPanel = {
          id: basic.uuid(),
          tabs: [newPage],
          activeTabId: newPage.id,
          widthRatio: 100,
        };
        const newPanels = [newPanel];
        const newFrame = { ...frame, splitPanels: newPanels };
        await $.post(
          "app/layout/saveLayout",
          pick(newFrame, layout.getLayoutConfKeys()),
        );
        // 与非空面板分支保持一致：先落盘选中项，避免 onLoadCatalogs 读回旧值
        await thunkAPI.dispatch(
          onSaveCatalogsConf({ activeCatalog: newBoardId }),
        );
        thunkAPI.dispatch(onInitSplitPanels(newPanels));
        // 新建文件后，重新加载数据目录
        thunkAPI.dispatch(onLoadCatalogs({ noLoading: true }));
      } else {
        const newPanels = cloneDeep(panels);
        const activePanel =
          newPanels.find((p) => p.id === workFrame.activePanelId) ||
          head(newPanels);
        activePanel.tabs = [...activePanel.tabs, newPage];
        activePanel.activeTabId = newPage.id;
        const newFrame = { ...frame, splitPanels: newPanels };
        await $.post(
          "app/layout/saveLayout",
          pick(newFrame, layout.getLayoutConfKeys()),
        );
        await thunkAPI.dispatch(
          onSaveCatalogsConf({ activeCatalog: newBoardId }),
        );
        thunkAPI.dispatch(onInitSplitPanels(newPanels));
        // 新建文件后，重新加载数据目录
        thunkAPI.dispatch(onLoadCatalogs({ noLoading: true }));
      }
      const newPageInfos = cloneDeep(pageInfos);
      const newPageInfo = newPageInfos.find((item) => item.id == "new");
      newPageInfo.id = newBoardId;
      newPageInfo.name = name;
      return { pageInfos: [...newPageInfos], createdId: newPageInfo.id };
    }
    return {
      pageInfos: pageInfos.filter((item) => item.id !== "new"),
      createdId: "",
    };
  },
);

// 重命名文件
export const onRenameFile = createAsyncThunk(
  "/book/renameFile",
  async (params: { id: string; name: string }, thunkAPI) => {
    const { id, name } = params;
    const resp = await $.post<Blocksboard.Item>(`app/board/renameBoard`, {
      id,
      name,
    });
    if (resp.isOk) {
      thunkAPI.dispatch(onRenameBoard({ id, name }));
      await thunkAPI.dispatch(onSaveCatalogsConf({ activeCatalog: id }));
      // 重命名文件后，重新加载数据目录
      thunkAPI.dispatch(
        onLoadCatalogs({ noLoading: true, skipAutoScroll: true }),
      );
    }
    return resp.isOk;
  },
);

// 克隆文件
export const onCloneFile = createAsyncThunk(
  "/book/cloneFile",
  async (params: { id: string }, thunkAPI) => {
    const { id } = params;
    const resp = await $.post<Blocksboard.Item>("app/board/cloneBoard", {
      id,
    });
    if (resp.isOk) {
      thunkAPI.dispatch(onLoadCatalogs({ noLoading: true }));
    } else {
      console.error(resp.message);
    }
  },
);

// 删除文件。当前打开的页面一并关掉，避免页签和目录还停在已删除项上
export const onDeleteFile = createAsyncThunk(
  "/book/deleteFile",
  async (params: { id: string }, thunkAPI) => {
    const prevState = thunkAPI.getState() as RootState;
    const prevInfos = prevState.book.pageInfos;
    const resp = await $.post<Book.PageInfo[]>("app/board/deleteBoard", {
      id: params.id,
    });
    if (!resp.isOk || !Array.isArray(resp.data)) {
      return prevInfos;
    }
    const nextInfos = resp.data;
    const remainIds = new Set(nextInfos.map((item) => item.id));
    const removedIds = prevInfos
      .map((item) => item.id)
      .filter((id) => id && id !== "new" && !remainIds.has(id));
    let closedTabIds: string[] = [];
    if (removedIds.length) {
      try {
        closedTabIds = await thunkAPI
          .dispatch(onCloseBoards(removedIds))
          .unwrap();
      } catch (error) {
        console.error(error);
      }
      thunkAPI.dispatch(
        onForgetBoards({ boardIds: removedIds, tabIds: closedTabIds || [] }),
      );
    }
    const prevActive = prevState.book.activeCatalog;
    if (prevActive && !remainIds.has(prevActive)) {
      const { workFrame } = thunkAPI.getState() as RootState;
      const panel =
        workFrame.splitPanels.find(
          (item) => item.id === workFrame.activePanelId,
        ) || head(workFrame.splitPanels);
      const activeTab = panel?.tabs.find((tab) => tab.id === panel.activeTabId);
      const nextActive =
        activeTab?.boardId && remainIds.has(activeTab.boardId)
          ? activeTab.boardId
          : "";
      thunkAPI.dispatch(onSelectCatalog(nextActive));
      await thunkAPI.dispatch(onSaveCatalogsConf({ activeCatalog: nextActive }));
    }
    return nextInfos;
  },
);

interface BookCatalogsConf {
  activeCatalog: string;
  expandedCatalogs: string[];
  filesDirectoryExpandedKeys: string[];
}

interface BookSession {
  splitPanels: WorkFrameState.SplitPanel[];
  activePanelId: string;
  catalogsConf: BookCatalogsConf;
}

interface BookChangeResult {
  current: string;
  books: string[];
  session: BookSession;
  switched?: boolean;
}

interface BookListResult {
  current: string;
  books: string[];
}

const bookText = (
  id: string,
  fallback: string,
) => {
  try {
    const translated = window.i18n?.text(id);
    if (translated && translated !== id && translated !== "i18n error") {
      return translated;
    }
  } catch (error) {
    console.error("book i18n failed:", error);
  }
  return fallback;
};

const promptBookName = (): Promise<string | null> => {
  return new Promise((resolve) => {
    let name = "";
    Modal.confirm({
      title: bookText("common.book.create.title", "新建笔记本"),
      content: React.createElement(
        "div",
        null,
        React.createElement(
          "div",
          { style: { marginBottom: 8 } },
          bookText("common.book.create.hint", "请输入笔记本名称"),
        ),
        React.createElement(Input, {
          autoFocus: true,
          placeholder: bookText(
            "common.book.create.placeholder",
            "笔记本名称",
          ),
          onChange: (event) => {
            name = event.target.value;
          },
        }),
      ),
      okText: bookText("common.ok", "确定"),
      cancelText: bookText("common.cancel", "取消"),
      onOk: () => resolve(name.trim()),
      onCancel: () => resolve(null),
    });
  });
};

const collectBookSession = (state: RootState): BookSession => {
  const { book: bookState, workFrame } = state;
  return {
    splitPanels: workFrame.splitPanels || [],
    activePanelId: workFrame.activePanelId || "",
    catalogsConf: {
      activeCatalog: bookState.activeCatalog || "",
      expandedCatalogs: (bookState.expandedCatalogs || []).map((key) =>
        String(key),
      ),
      filesDirectoryExpandedKeys: (
        bookState.filesDirectoryExpandedKeys || []
      ).map((key) => String(key)),
    },
  };
};

const applyBookSession = async (
  thunkAPI: { dispatch: (action: unknown) => unknown; getState: () => unknown },
  session: BookSession,
) => {
  const catalogsConf = session?.catalogsConf || {
    activeCatalog: "",
    expandedCatalogs: [],
    filesDirectoryExpandedKeys: ["files"],
  };
  await $.post("app/book/editCatalogsConf", catalogsConf);
  thunkAPI.dispatch(onInitSplitPanels(session?.splitPanels || []));
  thunkAPI.dispatch(onSetActivePanelId(session?.activePanelId || ""));
  thunkAPI.dispatch(onClearBoards({}));
  const state = thunkAPI.getState() as RootState;
  const newFrame = {
    ...state.frame,
    splitPanels: state.workFrame.splitPanels,
    activePanelId: state.workFrame.activePanelId,
  };
  await $.post(
    "app/layout/saveLayout",
    pick(newFrame, layout.getLayoutConfKeys()),
  );
  await thunkAPI.dispatch(onLoadCatalogs({ noLoading: true }));
};

const showBookError = (titleId: string, titleFallback: string, message?: string) => {
  Modal.error({
    title: bookText(titleId, titleFallback),
    content: message || titleFallback,
  });
};

// 避免新建/切换重叠。提前返回的请求不能把进行中的那次状态清掉。
let bookChangeLocked = false;

const finishBookSwitching = (state: BookState.Value) => {
  if (!bookChangeLocked) {
    state.bookSwitching = false;
  }
};

// 读取当前工作区的笔记本
export const onFetchBooks = createAsyncThunk("/book/list", async () => {
  const resp = await $.post<{ current: string; books: string[] }>(
    "app/book/list",
    {},
  );
  if (resp.isOk) {
    return resp.data;
  }
  return { current: "", books: [] as string[] };
});

// 切换笔记本
export const onSwitchBook = createAsyncThunk(
  "/book/switch",
  async (name: string, thunkAPI) => {
    if (bookChangeLocked) {
      return null;
    }
    const state = thunkAPI.getState() as RootState;
    if (!name || name === state.book.currentBook) {
      return null;
    }
    bookChangeLocked = true;
    try {
      const resp = await $.post<BookChangeResult>("app/book/switch", {
        name,
        session: collectBookSession(state),
      });
      if (!resp.isOk || !resp.data) {
        showBookError(
          "common.book.switch.failed",
          "切换笔记本失败",
          resp.message,
        );
        return null;
      }
      thunkAPI.dispatch({
        type: "book/onBookListUpdated",
        payload: resp.data,
      });
      await applyBookSession(thunkAPI, resp.data.session);
      return resp.data;
    } finally {
      bookChangeLocked = false;
    }
  },
);

// 新建笔记本并切换过去
export const onCreateBook = createAsyncThunk("/book/create", async (_, thunkAPI) => {
  if (bookChangeLocked) {
    return null;
  }
  bookChangeLocked = true;
  try {
    const name = await promptBookName();
    if (name === null) {
      return null;
    }
    if (!name) {
      showBookError(
        "common.book.create.failed",
        "新建笔记本失败",
        bookText("common.book.name.invalid", "笔记本名称无效"),
      );
      return null;
    }
    const latest = thunkAPI.getState() as RootState;
    const resp = await $.post<BookChangeResult>("app/book/create", {
      name,
      session: collectBookSession(latest),
    });
    if (!resp.isOk || !resp.data) {
      showBookError(
        "common.book.create.failed",
        "新建笔记本失败",
        resp.message,
      );
      return null;
    }
    thunkAPI.dispatch({
      type: "book/onBookListUpdated",
      payload: resp.data,
    });
    await applyBookSession(thunkAPI, resp.data.session);
    return resp.data;
  } finally {
    bookChangeLocked = false;
  }
});

// 重命名笔记本（弹窗确认放在组件侧，避免 pending 期间抽屉一直 loading）
export const onRenameBook = createAsyncThunk(
  "/book/rename",
  async (
    params: { oldName: string; newName: string },
    thunkAPI,
  ) => {
    const oldName = (params?.oldName || "").trim();
    const newName = (params?.newName || "").trim();
    if (bookChangeLocked || !oldName || !newName) {
      return null;
    }
    if (oldName === newName) {
      return null;
    }
    bookChangeLocked = true;
    try {
      const resp = await $.post<BookListResult>("app/book/rename", {
        oldName,
        newName,
      });
      if (!resp.isOk || !resp.data) {
        showBookError(
          "common.book.rename.failed",
          "重命名笔记本失败",
          resp.message,
        );
        return null;
      }
      return resp.data;
    } finally {
      bookChangeLocked = false;
    }
  },
);

// 删除笔记本；删当前书时切换到下一本并恢复会话
export const onDeleteBook = createAsyncThunk(
  "/book/delete",
  async (name: string, thunkAPI) => {
    if (bookChangeLocked || !name) {
      return null;
    }
    const state = thunkAPI.getState() as RootState;
    if ((state.book.books || []).length <= 1) {
      showBookError(
        "common.book.delete.failed",
        "删除笔记本失败",
        bookText("common.book.delete.last", "至少保留一本笔记本"),
      );
      return null;
    }
    bookChangeLocked = true;
    try {
      const resp = await $.post<BookChangeResult>("app/book/delete", {
        name,
        session: collectBookSession(state),
      });
      if (!resp.isOk || !resp.data) {
        showBookError(
          "common.book.delete.failed",
          "删除笔记本失败",
          resp.message,
        );
        return null;
      }
      if (resp.data.switched && resp.data.session) {
        thunkAPI.dispatch({
          type: "book/onBookListUpdated",
          payload: resp.data,
        });
        await applyBookSession(thunkAPI, resp.data.session);
      }
      return resp.data;
    } finally {
      bookChangeLocked = false;
    }
  },
);

// 保存笔记本排序
export const onReorderBooks = createAsyncThunk(
  "/book/reorder",
  async (books: string[], thunkAPI) => {
    const resp = await $.post<BookListResult>("app/book/reorder", { books });
    if (!resp.isOk || !resp.data) {
      showBookError(
        "common.book.reorder.failed",
        "笔记本排序失败",
        resp.message,
      );
      thunkAPI.dispatch(onFetchBooks());
      return null;
    }
    return resp.data;
  },
);

// book状态
export const bookSlice = createSlice<
  BookState.Value,
  SliceCaseReducers<BookState.Value>,
  string,
  SliceSelectors<BookState.Value>
>({
  name: "book",
  initialState: {
    catalogs: [],
    pageInfos: [],
    // 激活的目录
    activeCatalog: "",
    // 展开的目录
    expandedCatalogs: [],
    // 文件栏展开keys
    filesDirectoryExpandedKeys: [],
    // 展开状态是否改变
    confChanged: false,
    // 目录加载状态
    catalogsLoading: true,
    // 重命名文件的key
    renamingCatalog: "",
    // 创建源
    creatingOriginalCatalog: "",
    catalogsLoadVersion: 0,
    skipAutoScrollVersion: 0,
    skipAutoScrollRequestId: "",
    books: [],
    currentBook: "",
    bookSwitching: false,
    showManageDrawer: false,
  },
  reducers: {
    // 选择目录
    onSelectCatalog: (state, action) => {
      const activeKey = action.payload;
      // 新建还未完成的不能选中
      if (activeKey !== "new") {
        state.activeCatalog = activeKey;
        state.confChanged = true;
      }
    },
    // 设置展开的key
    onUpdatedExpandedCalalogs: (state, action) => {
      const keys = action.payload;
      state.expandedCatalogs = keys;
      state.confChanged = true;
    },
    // 更新文件栏展开keys
    onUpdatedFilesDirectoryExpandedKeys: (state, action) => {
      const keys = action.payload;
      state.filesDirectoryExpandedKeys = keys;
      state.confChanged = true;
    },
    // 新建文件
    onNewPending: (state, action) => {
      // 父级组件
      const parentId = action.payload?.parentId;
      // 当前选中的id
      const currentId = action.payload?.currentId;
      state.creatingOriginalCatalog = parentId || currentId || "";
      const activeCatalog = state.activeCatalog;
      const pageInfos = state.pageInfos.filter((item) => item.id != "new");
      // 锚点文件已不在目录中时，退回根级新建，避免读取 parentId 报错
      const insertAtRoot = () => {
        state.creatingOriginalCatalog = "";
        state.activeCatalog = "";
        state.pageInfos = [{ id: "new", name: "" }, ...pageInfos];
      };
      if (parentId) {
        const infos = cloneDeep(pageInfos);
        const parentIndex = infos.findIndex((item) => item.id === parentId);
        if (parentIndex < 0) {
          insertAtRoot();
        } else {
          infos.splice(parentIndex + 1, 0, { id: "new", name: "", parentId });
          // 自动展开父级组件
          state.expandedCatalogs = [...state.expandedCatalogs, parentId];
          state.pageInfos = infos;
        }
      } else if (currentId) {
        const infos = cloneDeep(pageInfos);
        const currentPageInfo = infos.find((item) => item.id === currentId);
        const currentIndex = infos.findIndex((item) => item.id === currentId);
        if (!currentPageInfo || currentIndex < 0) {
          insertAtRoot();
        } else {
          infos.splice(currentIndex + 1, 0, {
            id: "new",
            name: "",
            parentId: currentPageInfo.parentId,
          });
          state.pageInfos = infos;
        }
      } else if (activeCatalog) {
        // 如果有选中的目录，则在该目录旁边新建
        const infos = cloneDeep(pageInfos);
        const activeCatalogItem = infos.find(
          (item) => item.id === activeCatalog,
        );
        const activeIndex = infos.findIndex(
          (item) => item.id === activeCatalog,
        );
        if (!activeCatalogItem || activeIndex < 0) {
          insertAtRoot();
        } else {
          infos.splice(activeIndex + 1, 0, {
            id: "new",
            name: "",
            parentId: activeCatalogItem.parentId,
          });
          state.pageInfos = infos;
        }
      } else {
        // 如果没有选中的目录和父目录，则直接在第一位新建
        state.pageInfos = [{ id: "new", name: "" }, ...pageInfos];
      }
      state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
    },
    // 切换笔记本后先换标题并清掉上一本的目录，避免旧文件闪一下
    onBookListUpdated: (state, action) => {
      const payload = action.payload || {};
      state.books = payload.books || [];
      state.currentBook = payload.current || "";
      state.pageInfos = [];
      state.catalogs = [];
      state.activeCatalog = "";
      state.expandedCatalogs = [];
    },
    // 重命名文件
    onRenamePending: (state, action) => {
      const renameId = action.payload;
      state.renamingCatalog = renameId;
    },
    // 打开/关闭笔记本管理抽屉
    onShowBookManage: (state, action) => {
      state.showManageDrawer = !!action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onLoadCatalogs.pending, (state, action) => {
        const noLoading = get(action, "meta.arg.noLoading");
        if (noLoading) {
          state.catalogsLoading = false;
        } else {
          state.catalogsLoading = true;
        }
        const skipAutoScroll = get(action, "meta.arg.skipAutoScroll");
        if (skipAutoScroll) {
          state.skipAutoScrollRequestId = action.meta.requestId;
        }
      })
      .addCase(onLoadCatalogs.fulfilled, (state, action) => {
        const pageInfos = action.payload.pageInfos || [];
        state.pageInfos = pageInfos;
        const conf = action.payload.conf;
        const loadedActive = conf?.activeCatalog || "";
        // 配置里的选中项可能已删除，不在当前目录时清掉，避免新建文件读到空对象
        state.activeCatalog = pageInfos.some((item) => item.id === loadedActive)
          ? loadedActive
          : "";
        state.expandedCatalogs = conf.expandedCatalogs;
        state.filesDirectoryExpandedKeys = conf.filesDirectoryExpandedKeys;
        state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
        state.catalogsLoading = false;
        state.catalogsLoadVersion = state.catalogsLoadVersion + 1;
        if (action.meta.requestId === state.skipAutoScrollRequestId) {
          state.skipAutoScrollVersion = state.catalogsLoadVersion;
          state.skipAutoScrollRequestId = "";
        }
      })
      .addCase(onLoadCatalogs.rejected, (state, action) => {
        if (action.meta.requestId === state.skipAutoScrollRequestId) {
          state.skipAutoScrollRequestId = "";
        }
      })
      .addCase(onMoveCatalog.pending, (state, action) => {
        const moveInfo = action.meta.arg;
        state.pageInfos = book.moveCatalog(state.pageInfos, moveInfo);
        state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
      })
      .addCase(onMoveCatalog.fulfilled, (state, action) => {
        state.pageInfos = action.payload;
        state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
      })
      .addCase(onSaveCatalogsConf.fulfilled, (state, action) => {
        const saveSuccess = action.payload;
        state.confChanged = !saveSuccess;
      })
      .addCase(onDeleteFile.fulfilled, (state, action) => {
        const pageInfos = action.payload || [];
        state.pageInfos = pageInfos;
        state.catalogs = book.pageInfosToCatalogs(pageInfos);
        if (
          state.activeCatalog &&
          !pageInfos.some((item) => item.id === state.activeCatalog)
        ) {
          state.activeCatalog = "";
        }
      })
      .addCase(onCreateFile.fulfilled, (state, action) => {
        const createdId = action.payload.createdId;
        if (createdId) {
          state.activeCatalog = createdId;
        }
        state.creatingOriginalCatalog = "";
        state.pageInfos = action.payload.pageInfos;
        state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
      })
      .addCase(onRenameFile.fulfilled, (state, action) => {
        const renameSuccess = action.payload;
        if (renameSuccess) {
          state.renamingCatalog = "";
        }
      })
      .addCase(onFetchBooks.fulfilled, (state, action) => {
        state.books = action.payload.books || [];
        state.currentBook = action.payload.current || "";
      })
      .addCase(onSwitchBook.pending, (state) => {
        state.bookSwitching = true;
      })
      .addCase(onSwitchBook.fulfilled, (state, action) => {
        if (action.payload) {
          state.books = action.payload.books || [];
          state.currentBook = action.payload.current || "";
        }
        finishBookSwitching(state);
      })
      .addCase(onSwitchBook.rejected, (state) => {
        finishBookSwitching(state);
      })
      .addCase(onCreateBook.pending, (state) => {
        state.bookSwitching = true;
      })
      .addCase(onCreateBook.fulfilled, (state, action) => {
        if (action.payload) {
          state.books = action.payload.books || [];
          state.currentBook = action.payload.current || "";
        }
        finishBookSwitching(state);
      })
      .addCase(onCreateBook.rejected, (state) => {
        finishBookSwitching(state);
      })
      .addCase(onRenameBook.pending, (state) => {
        state.bookSwitching = true;
      })
      .addCase(onRenameBook.fulfilled, (state, action) => {
        if (action.payload) {
          state.books = action.payload.books || [];
          state.currentBook = action.payload.current || "";
        }
        // 不依赖 bookChangeLocked：finally 与 reducer 时序可能导致 loading 卡住
        state.bookSwitching = false;
      })
      .addCase(onRenameBook.rejected, (state) => {
        state.bookSwitching = false;
      })
      .addCase(onDeleteBook.pending, (state) => {
        state.bookSwitching = true;
      })
      .addCase(onDeleteBook.fulfilled, (state, action) => {
        if (action.payload) {
          state.books = action.payload.books || [];
          state.currentBook = action.payload.current || "";
        }
        state.bookSwitching = false;
      })
      .addCase(onDeleteBook.rejected, (state) => {
        state.bookSwitching = false;
      })
      .addCase(onReorderBooks.fulfilled, (state, action) => {
        if (action.payload) {
          state.books = action.payload.books || [];
          state.currentBook = action.payload.current || state.currentBook;
        }
      });
  },
});

export const {
  onSelectCatalog,
  onUpdatedExpandedCalalogs,
  onUpdatedFilesDirectoryExpandedKeys,
  onNewPending,
  onRenamePending,
  onShowBookManage,
} = bookSlice.actions;

export default bookSlice.reducer;

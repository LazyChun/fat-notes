/*
 * @Author: lazychun
 * @Date: 2026-09-14 22:50:30
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 22:51:05
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { book, basic, layout } from "utils";

import { RootState } from "reducers/store";
import { cloneDeep, get, head, isEmpty, pick } from "lodash";
import { onInitSplitPanels } from "reducers/frame/workSlice";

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

// 删除文件
export const onDeleteFile = createAsyncThunk(
  "/book/deleteFile",
  async (params: { id: string }, thunkAPI) => {
    const resp = await $.post<Book.PageInfo[]>("app/board/deleteBoard", {
      id: params.id,
    });
    if (resp.isOk) {
      return resp.data;
    }
    return [];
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
      if (parentId) {
        const infos = cloneDeep(pageInfos);
        const parentIndex = infos.findIndex((item) => item.id === parentId);
        infos.splice(parentIndex + 1, 0, { id: "new", name: "", parentId });
        // 自动展开父级组件
        state.expandedCatalogs = [...state.expandedCatalogs, parentId];
        state.pageInfos = infos;
      } else if (currentId) {
        const infos = cloneDeep(pageInfos);
        const currentPageInfo = infos.find((item) => item.id === currentId);
        const currentIndex = infos.findIndex((item) => item.id === currentId);
        infos.splice(currentIndex + 1, 0, {
          id: "new",
          name: "",
          parentId: currentPageInfo.parentId,
        });
        state.pageInfos = infos;
      } else if (activeCatalog) {
        // 如果有选中的目录，则在该目录下新建
        const infos = cloneDeep(pageInfos);
        const activeCatalogItem = infos.find(
          (item) => item.id === activeCatalog,
        );
        const activeIndex = infos.findIndex(
          (item) => item.id === activeCatalog,
        );
        infos.splice(activeIndex + 1, 0, {
          id: "new",
          name: "",
          parentId: activeCatalogItem.parentId,
        });
        state.pageInfos = infos;
      } else if (!parentId && !activeCatalog) {
        // 如果没有选中的目录和父目录，则直接再第一位新建
        state.pageInfos = [{ id: "new", name: "" }, ...pageInfos];
      }
      state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
    },
    // 重命名文件
    onRenamePending: (state, action) => {
      const renameId = action.payload;
      state.renamingCatalog = renameId;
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
        state.pageInfos = action.payload.pageInfos;
        const conf = action.payload.conf;
        state.activeCatalog = conf.activeCatalog;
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
        state.pageInfos = action.payload;
        state.catalogs = book.pageInfosToCatalogs(state.pageInfos);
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
      });
  },
});

export const {
  onSelectCatalog,
  onUpdatedExpandedCalalogs,
  onUpdatedFilesDirectoryExpandedKeys,
  onNewPending,
  onRenamePending,
} = bookSlice.actions;

export default bookSlice.reducer;

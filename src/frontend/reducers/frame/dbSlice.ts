/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:28:01
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 17:28:30
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { cloneDeep, head } from "lodash";
import { basic } from "utils";

// 加载数据库
export const onLoadDatabases = createAsyncThunk(
  "db/loadDatabases",
  async (_, thunkAPI) => {
    const resp = await $.post<Db.DbItem[]>("app/db/fetchAllDatabases");
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 删除数据库
export const onDeleteDatabase = createAsyncThunk(
  "db/deleteDatabase",
  async ({ dbId }: { dbId: string }) => {
    const resp = await $.post<Db.DbItem[]>("app/db/deleteDatabaseItem", {
      id: dbId,
    });
    if (resp.isOk) {
      return resp.data;
    } else {
      $.error(resp.message);
      return undefined;
    }
  },
);

// 保存数据表
export const onSaveDbTable = createAsyncThunk(
  "db/saveDbTable",
  async (params: {
    id: string;
    dbId: string;
    tableName: string;
    optionDisplayCols?: string[];
  }) => {
    const resp = await $.post<Db.DbItem[]>("app/db/saveDbTable", params);
    if (resp.isOk) {
      return {
        dbId: params.dbId,
        tableName: params.tableName,
        optionDisplayCols: params.optionDisplayCols,
        items: resp.data,
      };
    } else {
      $.error(resp.message);
      return undefined;
    }
  },
);

// 同步数据表
export const onSyncDbTable = createAsyncThunk(
  "db/syncDbTableCols",
  async (params: { id: string; dbId: string }) => {
    const resp = await $.post<Db.DbItem[]>("app/db/syncDbTableCols", params);
    if (resp.isOk) {
      return resp.data;
    } else {
      $.error(resp.message);
      return undefined;
    }
  },
);

// 同步数据库
export const onSyncDb = createAsyncThunk(
  "db/syncDb",
  async (params: { id: string }) => {
    const resp = await $.post<Db.DbItem[]>("app/db/syncDb", params);
    if (resp.isOk) {
      return resp.data;
    } else {
      $.error(resp.message);
      return undefined;
    }
  },
);

// 删除数据表
export const onDeleteDbTable = createAsyncThunk(
  "db/deleteDbTable",
  async ({ dbId, dbTableId }: { dbId: string; dbTableId: string }) => {
    const resp = await $.post<Db.DbItem[]>("app/db/deleteDbTable", {
      id: dbTableId,
      dbId,
    });
    if (resp.isOk) {
      return resp.data;
    } else {
      $.error(resp.message);
      return undefined;
    }
  },
);

// 刷新数据库连接池
export const onRefreshDbPool = createAsyncThunk(
  "db/refreshDbPool",
  async (_, thunkAPI) => {
    const resp = await $.post<Db.DbItem[]>("app/db/refreshDbPool");
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return undefined;
    }
  },
);

// 添加数据列
export const onAddDbTableCol = createAsyncThunk(
  "db/addDbTableCol",
  async (col: Db.AddDbColumn) => {
    const resp = await $.post<Db.DbItem[]>("app/db/addDbTableCol", col);
    if (resp.isOk) {
      return resp.data;
    }
    $.error(resp.message);
    return undefined;
  },
);

// 编辑数据列
export const onEditDbTableCol = createAsyncThunk(
  "db/editDbTableCol",
  async (col: Db.AddDbColumn) => {
    const resp = await $.post<Db.DbItem[]>("app/db/editDbTableCol", col);
    if (resp.isOk) {
      return resp.data;
    }
    $.error(resp.message);
    return undefined;
  },
);

// 删除数据列
export const onDeleteDbTableCol = createAsyncThunk(
  "db/deleteDbtableCol",
  async (params: Db.DeleteDbColumn) => {
    const resp = await $.post<Db.DbItem[]>("app/db/deleteDbTableCol", params);
    if (resp.isOk) {
      return resp.data;
    }
    $.error(resp.message);
    return undefined;
  },
);

interface DbHideCols {
  colIds: string[];
  dbId: string;
  dbTableId: string;
}

// 保存隐藏的数据列
export const onSaveHideCols = createAsyncThunk(
  "db/saveHideTableCols",
  async (params: DbHideCols) => {
    const resp = await $.post<Db.DbItem[]>("app/db/saveHideTableCols", params);
    if (resp.isOk) {
      return resp.data;
    }
    $.error(resp.message);
    return undefined;
  },
);

export const dbSlice = createSlice<
  DatabaseState.Value,
  SliceCaseReducers<DatabaseState.Value>,
  string,
  SliceSelectors<DatabaseState.Value>
>({
  name: "database",
  initialState: {
    loading: false,
    // 数据列表
    items: [],
    // 编辑的item  当id为new时为新增
    editItem: undefined,
    // 打开的数据库
    expandedDbKeys: [],
    // 激活的key
    activeDbKey: "",
    // 编辑的table
    editTable: undefined,
  },
  reducers: {
    // 选择数据表
    onSelectDbTable: (state, action) => {
      const payload = action.payload;
      state.activeDbKey = payload;
    },
    // 打开新增数据库弹框
    onNewDb: (state) => {
      state.editItem = {
        id: basic.newId(),
        dbType: "fatsql",
        enable: true,
        tables: [],
        sqlite3Id: basic.uuid(8),
        storeInGit: true,
        name: "",
      };
    },
    // 编辑数据库
    onEditDb: (state, action) => {
      const id = action.payload;
      const item = state.items.find((i) => i.id === id);
      state.editItem = cloneDeep(item);
    },
    // 关闭数据库编辑弹框
    onCloseDb: (state) => {
      state.editItem = undefined;
    },
    // 打开新增数据表弹框
    onNewDbTable: (state, action) => {
      const dbId = action.payload;
      state.editTable = {
        dbId,
        id: basic.newId(),
        tableName: "",
      };
    },
    // 编辑数据表弹框
    onEditDbTable: (state, action) => {
      const { dbId, dbTableId } = action.payload;
      const database = state.items.find((item) => item.id === dbId);
      const dbTable = database.tables?.find((item) => item.id === dbTableId);
      state.editTable = {
        dbId,
        ...dbTable,
      };
    },
    // 关闭数据表弹框
    onCloseDbTable: (state) => {
      state.editTable = undefined;
    },
    // 更新展开keys
    onExpandKeys: (state, action) => {
      const keys = action.payload;
      state.expandedDbKeys = keys;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(onLoadDatabases.pending, (state, _) => {
        state.loading = true;
      })
      .addCase(onLoadDatabases.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        if (!state.activeDbKey) {
          const firstItem = head(action.payload);
          if (firstItem) {
            if (firstItem.tables?.length) {
              state.activeDbKey = head(firstItem.tables)?.id;
              if (!state.expandedDbKeys.includes(firstItem.id)) {
                state.expandedDbKeys = [...state.expandedDbKeys, firstItem.id];
              }
            } else {
              state.activeDbKey = firstItem.id;
            }
          }
        }
      })
      .addCase(onRefreshDbPool.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onDeleteDatabase.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onDeleteDbTable.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onSaveDbTable.fulfilled, (state, action) => {
        if (action.payload) {
          const { tableName, dbId, items } = action.payload;
          state.items = items;
          if (!state.expandedDbKeys.includes(dbId)) {
            state.expandedDbKeys = [...state.expandedDbKeys, dbId];
          }
          const item = items.find((item) => item.id === dbId);
          const table = item.tables?.find((t) => t.tableName === tableName);
          if (table) {
            state.activeDbKey = table.id;
          }
        }
      })
      .addCase(onSyncDbTable.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onAddDbTableCol.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onEditDbTableCol.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onSaveHideCols.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onDeleteDbTableCol.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      })
      .addCase(onSyncDb.fulfilled, (state, action) => {
        if (action.payload) {
          state.items = action.payload;
        }
      });
  },
});

export const {
  onNewDb,
  onCloseDb,
  onSelectDbTable,
  onEditDb,
  onNewDbTable,
  onEditDbTable,
  onCloseDbTable,
  onExpandKeys,
} = dbSlice.actions;

export default dbSlice.reducer;

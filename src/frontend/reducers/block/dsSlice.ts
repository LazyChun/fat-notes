/*
 * @Author: lazychun
 * @Date: 2026-09-14 23:47:34
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 23:47:34
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";

// 加载数据数据源
export const onLoadDataSources = createAsyncThunk(
  "ds/loadDataSources",
  async () => {
    const resp = await $.post<Db.DbSourceItem[]>("app/ds/fetchAllDbSources");
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 删除数据源表
export const onDeleteDsTable = createAsyncThunk(
  "ds/deleteDsTable",
  async (params: { dsId: string; dsTableId: string }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/deleteDsTable",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 创建数据源表
export const onCreateDsTable = createAsyncThunk(
  "ds/createDsTable",
  async (params: {
    dsId: string;
    name: string;
    dbId: string;
    dbTableId: string;
  }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/createDsTable",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 修改数据源表
export const onUpdateDsTable = createAsyncThunk(
  "ds/updateDsTable",
  async (params: { dsId: string; dsTableId: string; name: string }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/updateDsTable",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 修改数据源列名
export const onEditDsCol = createAsyncThunk(
  "ds/editDsCol",
  async (params: {
    dsId: string;
    dsTableId: string;
    dsTableColId: string;
    colType: string;
    name: string;
    unit?: string;
    precision?: number;
  }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/editDsTableCol",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 修改数据源列展示项
export const onUpdateDsCols = createAsyncThunk(
  "ds/updateDsCols",
  async (params: { dsId: string; dsTableId: string; dbColIds: string[] }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/updateDsTableCols",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 删除fatsql数据源表
export const onDeleteFatSqlDsTable = createAsyncThunk(
  "ds/deleteFatSqlDsTable",
  async (params: { dsId: string; dsTableId: string }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/deleteFatSqlDsTable",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// 创建fatSql数据源表
export const onCreateFatSqlDsTable = createAsyncThunk(
  "ds/createFatSqlDsTable",
  async (params: { dsId: string; dbId: string; name: string }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/createPrivateFatSqlTable",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// fatsql数据源表添加列
export const onAddFatSqlDsCol = createAsyncThunk(
  "ds/addFatSqlDsCol",
  async (params: {
    dsId: string;
    dsTableId: string;
    dsColId: string;
    name: string;
    colType?: string;
    autoCreate?: boolean;
    dataType: string;
    required?: boolean;
    entity?: Db.DbColumnEntity;
    unit?: string;
    precision?: number;
  }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/addFatSqlDsCol",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// fatsql删除数据列
export const onDeleteFatSqlDsCol = createAsyncThunk(
  "ds/deleteFatSqlDsCol",
  async (params: { dsId: string; dsTableId: string; dsColId: string }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/deleteFatSqlDsCol",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

// fatsql编辑数据列
export const onEditFatSqlDsCol = createAsyncThunk(
  "ds/editFatSqlDsCol",
  async (params: {
    dsId: string;
    dsTableId: string;
    dsColId: string;
    name: string;
    autoCreate?: boolean;
    dataType: string;
    required?: boolean;
    entity?: Db.DbColumnEntity;
  }) => {
    const resp = await $.post<Db.DbSourceItem[]>(
      "app/ds/editFatSqlDsCol",
      params,
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

export const dsSlice = createSlice<
  DSourceState.Value,
  SliceCaseReducers<DSourceState.Value>,
  string,
  SliceSelectors<DSourceState.Value>
>({
  name: "dataSource",
  initialState: {
    loading: false,
    sources: [],
  },
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(onLoadDataSources.pending, (state) => {
        state.loading = true;
      })
      .addCase(onDeleteDsTable.pending, (state) => {
        state.loading = true;
      })
      .addCase(onCreateDsTable.pending, (state) => {
        state.loading = true;
      })
      .addCase(onUpdateDsTable.pending, (state) => {
        state.loading = true;
      })
      .addCase(onEditDsCol.pending, (state) => {
        state.loading = true;
      })
      .addCase(onUpdateDsCols.pending, (state) => {
        state.loading = true;
      })
      .addCase(onDeleteFatSqlDsTable.pending, (state) => {
        state.loading = true;
      })
      .addCase(onCreateFatSqlDsTable.pending, (state) => {
        state.loading = true;
      })
      .addCase(onAddFatSqlDsCol.pending, (state) => {
        state.loading = true;
      })
      .addCase(onEditFatSqlDsCol.pending, (state) => {
        state.loading = true;
      })
      .addCase(onDeleteFatSqlDsCol.pending, (state) => {
        state.loading = true;
      })
      .addCase(onLoadDataSources.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onDeleteDsTable.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onCreateDsTable.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onUpdateDsTable.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onEditDsCol.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onUpdateDsCols.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onDeleteFatSqlDsTable.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onCreateFatSqlDsTable.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onAddFatSqlDsCol.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onEditFatSqlDsCol.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      })
      .addCase(onDeleteFatSqlDsCol.fulfilled, (state, action) => {
        state.sources = action.payload;
        state.loading = false;
      });
  },
});

export const {} = dsSlice.actions;

export default dsSlice.reducer;

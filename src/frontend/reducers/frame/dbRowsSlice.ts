/*
 * @Author: lazychun
 * @Date: 2026-09-14 18:15:46
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 18:15:46
 */
import { RootState } from "reducers/store";
import { basic, filter } from "utils";

import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { isEmpty } from "lodash";

interface DbInput {
  dbId: string;
  dbTableId: string;
}

// 查询表数据
export const onQueryTableData = createAsyncThunk(
  "db/queryTableData",
  async ({ dbId, dbTableId }: DbInput, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    const dbRows = state.dbRows;
    const resp = await $.post<Query.PaginationResult<Db.DbRow>>(
      "app/db/queryDbTableData",
      {
        dbId,
        dbTableId,
        pagination: dbRows.pagination,
        items: dbRows.filterItems,
      },
    );
    if (resp.isOk) {
      return resp.data;
    }
    return undefined;
  },
);

interface RowsExport extends DbInput {
  // 文件类型
  exportType: string;
}

// 导出数据 pip install pandas openpyxl
export const onExportData = createAsyncThunk(
  "db/exportTableData",
  async ({ dbId, dbTableId, exportType }: RowsExport, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    const { filterItems, pagination, selectedKeys } = state.dbRows;
    const selectedIds = selectedKeys.map((key) => Number(key));
    const newFilterItems = isEmpty(selectedIds)
      ? filterItems
      : [
          ...filterItems,
          {
            id: basic.uuid(),
            keyword: "ID",
            value: selectedIds.join(filter.valuesSplit()),
            operator: "equal",
          },
        ];
    const resp = await $.post<{ fileName: string }>(
      "app/db/exportDbTableRows",
      {
        dbId,
        dbTableId,
        exportType,
        pagination: {
          ...pagination,
          page: 1,
          pageSize: Number.MAX_SAFE_INTEGER,
        },
        items: newFilterItems,
      },
    );
    if (resp.isOk) {
      return resp.data.fileName;
      // 导出成功，打开文件夹
    } else {
      $.error(resp.message);
      return "";
    }
  },
);

interface RowsSort extends DbInput {
  moveRowId: number;
  targetRowId: number;
  position: string;
}

// 移动行
export const onSortRows = createAsyncThunk(
  "db/sortRows",
  async (params: RowsSort, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    const dbRows = state.dbRows;
    const { filterItems, pagination } = dbRows;
    const resp = await $.post("app/db/sortDbTableRows", {
      ...params,
      pagination,
      items: filterItems,
    });
    if (resp.isOk) {
      thunkAPI.dispatch(
        onQueryTableData({ dbTableId: params.dbTableId, dbId: params.dbId }),
      );
    } else {
      $.error(resp.message);
      thunkAPI.dispatch(
        onQueryTableData({ dbTableId: params.dbTableId, dbId: params.dbId }),
      );
    }
  },
);

interface UpdateRow extends DbInput {
  id: number;
  params: Db.DbRow;
}

// 更新表数据值
export const onUpdateTableRow = createAsyncThunk(
  "db/updateDbTableRow",
  async (row: UpdateRow, thunkAPI) => {
    const resp = await $.post("app/db/updateDbTableRow", row);
    if (resp.isOk) {
      thunkAPI.dispatch(
        onQueryTableData({ dbId: row.dbId, dbTableId: row.dbTableId }),
      );
      return true;
    } else {
      $.error(resp.message);
      return false;
    }
  },
);

interface DbAddRows extends DbInput {
  insertType: string;
  targetRowId?: number;
  newItems: Db.DbRow[];
}

// 添加行
export const onAddRows = createAsyncThunk(
  "db/addDbTableRows",
  async (
    { insertType, dbId, dbTableId, targetRowId, newItems }: DbAddRows,
    thunkAPI,
  ) => {
    const resp = await $.post("app/db/addDbTableRows", {
      dbId,
      dbTableId,
      targetRowId,
      insertType,
      newItems,
    });
    if (resp.isOk) {
      thunkAPI.dispatch(onQueryTableData({ dbId, dbTableId }));
    } else {
      $.error(resp.message);
    }
  },
);

interface DbDeleteRows extends DbInput {
  ids: number[];
}

// 删除行
export const onDeleteRows = createAsyncThunk(
  "db/deleteDbTableRows",
  async (params: DbDeleteRows, thunkAPI) => {
    const resp = await $.post("app/db/deleteDbTableRows", params);
    if (resp.isOk) {
      thunkAPI.dispatch(
        onQueryTableData({ dbId: params.dbId, dbTableId: params.dbTableId }),
      );
    }
  },
);

export const dbRowsSlice = createSlice<
  DatabaseState.RowsVale,
  SliceCaseReducers<DatabaseState.RowsVale>,
  string,
  SliceSelectors<DatabaseState.RowsVale>
>({
  name: "dbRows",
  initialState: {
    rows: [],
    pagination: {
      page: 1,
      pageSize: 10,
    },
    total: 0,
    filterItems: [],
    // 多选选中的keys
    selectedKeys: [],
  },
  reducers: {
    onPaginationChange: (state, action) => {
      const { page, pageSize } = action.payload;
      state.pagination.page = page;
      state.pagination.pageSize = pageSize;
    },
    // 选中行
    onSelectRows: (state, action) => {
      const keys = action.payload;
      state.selectedKeys = keys;
    },

    // 行排序
    onSortOriginRows: (state, action) => {
      const newRows = action.payload;
      state.rows = newRows;
    },
    // 更新过滤条件
    onUpdateFitler: (state, action) => {
      const filterItems = action.payload;
      state.filterItems = filterItems;
    },
    // 清空数据
    onClearData: (state) => {
      state.rows = [];
      state.pagination = {
        page: 1,
        pageSize: 10,
      };
      state.total = 0;
      state.filterItems = [];
      state.selectedKeys = [];
    },
  },
  extraReducers(builder) {
    builder
      .addCase(onQueryTableData.fulfilled, (state, action) => {
        if (!action.payload) {
          return;
        }
        const queryResult = action.payload;
        state.rows = queryResult.items || [];
        state.total = queryResult.count || 0;
      })
      .addCase(onDeleteRows.fulfilled, (state) => {
        state.selectedKeys = [];
      });
  },
});

export const {
  onSelectRows,
  onClearData,
  onSortOriginRows,
  onPaginationChange,
  onUpdateFitler,
} = dbRowsSlice.actions;

export default dbRowsSlice.reducer;

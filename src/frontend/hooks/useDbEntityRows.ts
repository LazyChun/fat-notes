/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:40:48
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:40:48
 */
import { get, isEmpty, uniq } from "lodash";
import { Key, Reducer, useEffect, useMemo, useReducer } from "react";
import { filter } from "utils";

interface RowsMap {
  [columnId: string]: Db.DbRow[];
}

interface UseDbEntityRowsProps {
  columns: Db.DbColumn[];
  data: Db.DbRow[];
}

// 定义 Action 类型
type RowsMapAction = {
  type: "SET_COLUMN_ROWS";
  columnId: string;
  rows: Db.DbRow[];
};

// 定义 reducer 函数
const rowsMapReducer: Reducer<RowsMap, RowsMapAction> = (state, action) => {
  switch (action.type) {
    case "SET_COLUMN_ROWS":
      return { ...state, [action.columnId]: action.rows };
    default:
      return state;
  }
};

const useDbEntityRows = (props: UseDbEntityRowsProps) => {
  const { columns, data } = props;
  const [rowsMap, dispatch] = useReducer(rowsMapReducer, {});
  const entityCols = columns.filter((col) => col.dataType === "entity");
  const tagsCols = columns.filter((col) => col.dataType === "tags");
  const qryCol = async (column: Db.DbColumn) => {
    const entity = column?.entity;
    if (!entity) {
      return;
    }
    let ids: Key[] = [];
    if (column.dataType === "entity") {
      ids = data.map((item) => Number(get(item, column.name)));
    } else {
      data.forEach((item) => {
        const value = String(get(item, column.name));
        const values = value.split(filter.valuesSplit());
        ids = ids.concat(values);
      });
    }
    ids = uniq(ids.filter((item) => item));
    if (isEmpty(ids)) {
      return;
    }
    const resp = await $.post<Db.DbRow[]>("app/db/displayItems", {
      dbTableId: entity?.dbTableId,
      dbId: entity?.dbId,
      ids: ids,
    });
    if (resp.isOk) {
      dispatch({
        type: "SET_COLUMN_ROWS",
        columnId: column.id,
        rows: resp.data,
      });
    }
  };
  useEffect(() => {
    entityCols.forEach((col) => {
      qryCol(col);
    });
  }, [JSON.stringify(entityCols), JSON.stringify(data)]);

  useEffect(() => {
    tagsCols.forEach((col) => {
      qryCol(col);
    });
  }, [JSON.stringify(tagsCols), JSON.stringify(data)]);
  const getColRows = (colId: string) => {
    return rowsMap[colId] || [];
  };
  const refreshTrigger = useMemo(() => {
    return Math.random();
  }, [JSON.stringify(rowsMap)]);
  return { getColRows, refreshTrigger };
};

export default useDbEntityRows;

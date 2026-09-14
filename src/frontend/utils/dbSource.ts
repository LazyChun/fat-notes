/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:35:57
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:35:57
 */
import { isEmpty, lowerCase } from "lodash";
import { ReactNode } from "react";
import { basic, filter, time } from "utils";

// 获取默认配置
const getFatSqlDefault = (bookId: string, fileId: string, widgetId: string) => {
  return {
    id: basic.uuid(),
    pagePrivate: false,
    blockPath: [bookId, fileId, widgetId],
    tables: [{ id: basic.uuid(), name: "数据表", columns: [] }],
  } as Db.DbSourceItem;
};

// 获取过滤配置
const getFilterOptionsByCols = (
  cols: Db.DbColumn[],
  i18nText: (key: string) => string,
  dbItems?: Db.DbItem[],
) => {
  return cols.map((col) => {
    const selectOptions =
      col.dataType === "boolean"
        ? [
            { value: "true", label: i18nText("common.bool.true") },
            { value: "false", label: i18nText("common.bool.false") },
          ]
        : undefined;
    return {
      keyword: col.name,
      label: col.name,
      operators: filter.getDefaultOperators(col.dataType),
      selectOptions,
      pagination: ["entity", "tags"].includes(col.dataType)
        ? {
            queryUrl: "app/db/querySelectOptions",
            queryParams: {
              dbId: col.entity?.dbId,
              dbTableId: col.entity?.dbTableId,
              pageSize: 20,
            },
            searchPlaceholder: i18nText(
              "common.filter.entity.selector.placeholder",
            ),
            displayUrl: "app/db/displayItems",
            displayParams: {
              dbId: col.entity?.dbId,
              dbTableId: col.entity?.dbTableId,
            },
            displayCols: getDisplayCols(col, dbItems),
          }
        : undefined,
    } as Filter.Option;
  });
};

const getDisplayCols = (col: Db.DbColumn, dbItems?: Db.DbItem[]) => {
  const entity = col.entity;
  if (!dbItems || !entity) {
    return [];
  }
  const dbItem = dbItems.find((item) => item.id === entity.dbId);
  if (!dbItem) {
    return [];
  }
  const dbTable = dbItem.tables?.find((item) => item.id === entity.dbTableId);
  if (!dbTable) {
    return [];
  }
  const optionDisplayCols = dbTable.optionDisplayCols;
  if (isEmpty(optionDisplayCols)) {
    const displayCol = entity.displayCol;
    if (!displayCol) {
      return [];
    }
    const dbColumn = dbTable.columns?.find((item) => item.id === displayCol);
    return [{ dataIndex: dbColumn.name, title: dbColumn.name }];
  }
  return dbTable.columns
    .filter((col) => optionDisplayCols.includes(col.id))
    .map((col) => {
      return {
        dataIndex: col.name,
        title: col.name,
      };
    });
};

// 数据库列表转为文件树结构
const databasesToTreeData = (
  databases: Db.DbItem[],
  renderTitle?: (dbItem: Db.DbItem, table?: Db.DbTable) => ReactNode,
) => {
  const treeData = databases.map((database) => {
    const data: Db.DbItemTreeNode = {
      id: database.id,
      key: database.id,
      title: renderTitle?.(database, undefined),
      children:
        database.tables?.map((table) => {
          return {
            id: table.id,
            key: table.id,
            title: renderTitle?.(database, table),
          };
        }) || [],
    };
    return data;
  });
  return treeData;
};

// 获取fatSql的插入数据的默认值
const getFatsqlDefaultRow = (columns: Db.DbColumn[]) => {
  let values = {};
  columns.forEach((column) => {
    let value = null;
    if (column.required && lowerCase(column.name) !== "id") {
      switch (column.dataType) {
        case "number":
          value = 0;
          break;
        case "text":
          value = "text";
          break;
        case "boolean":
          value = 0;
          break;
        case "date":
          value = time.now();
          break;
      }
    }
    if (lowerCase(column.name) !== "id") {
      // @ts-ignore
      values[column.name] = value;
    }
  });
  return values;
};

// 获取fatSql的插入数据的默认值
const getMysqlDefaultRow = (columns: Db.DbColumn[]) => {
  let values = {};
  console.log("columns====>>>>>AGGG", columns);
  columns.forEach((column) => {
    let value = null;
    if (
      column.required &&
      (lowerCase(column.name) !== "id" || !column.primary)
    ) {
      switch (column.dataType) {
        case "number":
          value = 0;
          break;
        case "text":
          value = "text";
          break;
        case "string":
          value = "text";
          break;
        case "boolean":
          value = 0;
          break;
        case "date":
          value = time.now();
          break;
      }
    }
    if (lowerCase(column.name) !== "id" || !column.primary) {
      // @ts-ignore
      values[column.name] = value;
    }
  });
  return values;
};

const getMariaDbDefaultRow = (columns: Db.DbColumn[]) => {
  return getMysqlDefaultRow(columns);
};

const getPostgreSqlDefaultRow = (columns: Db.DbColumn[]) => {
  return getMysqlDefaultRow(columns);
};

const getTimescaleDbDefaultRow = (columns: Db.DbColumn[]) => {
  return getPostgreSqlDefaultRow(columns);
};

// 获取实体选择下联选项
const getEntityOptions = (dbItems: Db.DbItem[]) => {
  const options: UI.Option[] = dbItems.map((dbItem) => {
    return {
      label: dbItem.name,
      value: dbItem.id,
      children: dbItem.tables?.map((t) => ({
        label: t.tableName,
        value: t.id,
      })),
    };
  });
  return options;
};

export default {
  getFatSqlDefault,
  getFilterOptionsByCols,
  databasesToTreeData,
  getFatsqlDefaultRow,
  getEntityOptions,
  getMysqlDefaultRow,
  getMariaDbDefaultRow,
  getPostgreSqlDefaultRow,
  getTimescaleDbDefaultRow,
  getDisplayCols,
};

/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:37:05
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:37:05
 */
import { filter, dbSource } from "utils";

// 获取过滤配置
const getDsFilterOptionsByCols = (
  dsCols: Db.DbsColumn[],
  dbId: string,
  dbTableId: string,
  i18nText: (key: string) => string,
  dbItems?: Db.DbItem[],
) => {
  const dbItem = dbItems?.find((item) => item.id === dbId);
  if (!dbItem) {
    return [];
  }
  const dbTable = dbItem.tables?.find((t) => t.id === dbTableId);
  const dbCols = dbTable?.columns;
  if (!dbCols) {
    return [];
  }

  return dsCols
    .map((dsCol) => {
      const col = dbCols.find((item) => item.id === dsCol.dbColumnId);
      if (!col) {
        return null;
      }
      const selectOptions =
        col.dataType === "boolean"
          ? [
              { value: "true", label: i18nText("common.bool.true") },
              { value: "false", label: i18nText("common.bool.false") },
            ]
          : undefined;
      return {
        keyword: col.name,
        label: dsCol.name,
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
              displayCols: dbSource.getDisplayCols(col, dbItems),
            }
          : undefined,
      } as Filter.Option;
    })
    .filter((item) => item);
};

export default {
  getDsFilterOptionsByCols,
};

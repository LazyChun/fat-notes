import { useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { intersectionBy } from "lodash";

const useDbs = () => {
  const i18n = useI18n();
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbItems = useAppSelector((state) => state.db.items);
  // 通过query获取数据源表名（指标名称）
  const getDsNameByQuery = (query: Block.Query) => {
    if (query.type === "query") {
      const dsItem = dsItems.find((item) => item.id === query.dbSource);
      const dsTable = dsItem?.tables?.find(
        (t) => t.id === query.dataConfig?.dsTableId,
      );
      if (dsTable) {
        return dsTable.name;
      }
      return "--";
    }
    if (query.expressionConfig?.type === "math") {
      return query.expressionConfig?.mathValue || "";
    }
    if (query.expressionConfig?.type === "condition") {
      return i18n.text("block.query.expression");
    }
    return "--";
  };

  // 通过query获取数据库表名
  const getDbNameByQuery = (query: Block.Query) => {
    if (query.type === "query") {
      const dsItem = dsItems.find((item) => item.id === query.dbSource);
      const dbItem = dbItems.find((item) => item.id === dsItem.dbId);
      const dsTable = dsItem.tables.find(
        (t) => t.id === query.dataConfig?.dsTableId,
      );
      const dbTable = dbItem.tables.find((t) => t.id === dsTable.dbTableId);
      if (dbTable) {
        return dbTable.tableName;
      }
      return "--";
    }
    if (query.expressionConfig?.type === "math") {
      return query.expressionConfig?.mathValue || "";
    }
    if (query.expressionConfig?.type === "condition") {
      return i18n.text("block.query.expression");
    }
    return "--";
  };
  // 通过dsItem 获取dbItem
  const getDbItemByDsItemId = (dsItemId: string) => {
    const dsItem = dsItems?.find((item) => item.id === dsItemId);
    const dbItem = dbItems?.find((dbItem) => dbItem.id === dsItem?.dbId);
    return dbItem;
  };

  // 通过dsColumnId 获取dsColumn name
  const getDsColByDsColumnId = (query: Block.Query, dsColId: string) => {
    if (!query) {
      return undefined;
    }
    const dsItemId = query.dbSource;
    const dsItem = dsItems?.find((item) => item.id === dsItemId);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query.dataConfig?.dsTableId,
    );

    const dsCol = dsTable?.columns?.find((item) => item.id === dsColId);
    return dsCol;
  };

  // 获取指标列
  const getMetricDsCol = (query: Block.Query) => {
    if (!query) {
      return undefined;
    }
    const dsItemId = query.dbSource;
    const dsItem = dsItems?.find((item) => item.id === dsItemId);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query.dataConfig?.dsTableId,
    );
    const dsCol = dsTable?.columns?.find((item) => item.colType === "metric");
    return dsCol;
  };

  // 通过dsColumnId queries获取dsColumn name
  const getDsColByQueriesAndDsColId = (
    queries: Block.Query[],
    dsColId: string,
  ) => {
    const query = queries.find(
      (q) =>
        q.type === "query" &&
        q.dataConfig?.funcs?.find((f) =>
          f.dimensions?.find((d) => d.dsColumnId === dsColId),
        ),
    );
    if (query) {
      return getDsColByDsColumnId(query, dsColId);
    }
    for (const query of queries) {
      const dsCol = getDsColByDsColumnId(query, dsColId);
      if (dsCol) {
        return dsCol;
      }
    }
  };

  // 通过dsColId与query获取dbCol
  const getDbColByDsColIdAndQuery = (dsColId: string, query: Block.Query) => {
    if (!query || query.type !== "query") {
      return undefined;
    }
    const dsItem = dsItems?.find((dsItem) => dsItem?.id === query?.dbSource);
    const dbItem = dbItems?.find((dbI) => dbI?.id === dsItem?.dbId);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query?.dataConfig?.dsTableId,
    );
    const dbTable = dbItem?.tables?.find((t) => t?.id === dsTable?.dbTableId);
    const dsCol = dsTable?.columns?.find((col) => col?.id === dsColId);
    const dbCol = dbTable?.columns?.find((c) => c?.id === dsCol?.dbColumnId);
    return dbCol;
  };

  // 取queries维度交集
  const getIntersectDimensions = (queries: Block.Query[]) => {
    return intersectionBy(
      ...queries
        .filter((query) => query.type === "query")
        .map((query) => getDimensionsByQuery(query)),
      "id",
    );
  };

  // 获取一个query中的维度
  const getDimensionsByQuery = (query: Block.Query) => {
    const dsItem = dsItems?.find((dsItem) => dsItem?.id === query?.dbSource);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query?.dataConfig?.dsTableId,
    );
    const dsCols =
      dsTable?.columns?.filter((c) => c.colType === "dimension") || [];
    return dsCols;
  };

  return {
    dsItems,
    dbItems,
    getDsNameByQuery,
    getDbNameByQuery,
    getDbItemByDsItemId,
    getDsColByDsColumnId,
    getDbColByDsColIdAndQuery,
    getDsColByQueriesAndDsColId,
    getIntersectDimensions,
    getMetricDsCol,
  };
};

export default useDbs;

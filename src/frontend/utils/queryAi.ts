import { FUNC_TYPES } from "enums";
import basic from "./basic";
import filter from "./filter";

export interface QueryAiColumn {
  id: string;
  name: string;
  dbColumnName: string;
  colType?: string;
  dataType?: string;
}

export interface QueryAiTable {
  id: string;
  name: string;
  columns: QueryAiColumn[];
}

export interface QueryAiSibling {
  id: string;
  refId: string;
}

export interface QueryAiFilter {
  keyword: string;
  operator: string;
  value?: string;
}

export interface QueryAiFunc {
  funcId: string;
  type: string;
  dimensionsType?: string;
  dimensionIds: string[];
  value?: string;
  otherValues?: Record<string, string | boolean>;
}

export interface QueryAiOrder {
  colId: string;
  direction: string;
}

export interface QueryAiTableConfig {
  nameColId?: string;
  valueColId?: string;
  valueAgg?: string;
  groups: string[];
  orderBy: QueryAiOrder[];
  limit?: number;
}

export interface QueryAiConditionItem {
  relation: string;
  queryId: string;
  refId?: string;
  aggregation: string;
  operator: string;
  compareValue?: string;
}

export interface QueryAiCondition {
  items: QueryAiConditionItem[];
  trueValue?: string;
  falseValue?: string;
  trueValueAggregation?: string;
  falseValueAggregation?: string;
}

export interface QueryAiExpression {
  type: string;
  mathValue?: string;
  conditions: QueryAiCondition[];
}

export interface GeneratedQueryConfig {
  summary: string;
  warnings: string[];
  mode: string;
  dsTableId?: string;
  queryType?: string;
  interval?: number;
  intervalUnit?: string;
  filters: QueryAiFilter[];
  funcs: QueryAiFunc[];
  table?: QueryAiTableConfig;
  expression?: QueryAiExpression;
}

export interface QueryAiPreviewLine {
  label: string;
  text: string;
}

const columnName = (tables: QueryAiTable[], id?: string) => {
  if (!id) {
    return "";
  }
  for (const table of tables) {
    const col = table.columns.find((item) => item.id === id);
    if (col) {
      return col.name || col.dbColumnName;
    }
  }
  return id;
};

const funcName = (func: QueryAiFunc, tables: QueryAiTable[]) => {
  const funcType = FUNC_TYPES.find((item) =>
    item.children.some((child) => String(child.funcId) === func.funcId),
  );
  const name =
    funcType?.children.find((child) => String(child.funcId) === func.funcId)
      ?.name ||
    func.funcId;
  const dimensions = (func.dimensionIds || [])
    .map((id) => columnName(tables, id))
    .filter((item) => item);
  if (dimensions.length) {
    return `${name} by ${dimensions.join(", ")}`;
  }
  if (func.value) {
    return `${name} ${func.value}`;
  }
  return name;
};

const filterLabel = (tables: QueryAiTable[], keyword: string) => {
  for (const table of tables) {
    const col = table.columns.find(
      (item) => item.dbColumnName === keyword || item.name === keyword,
    );
    if (col) {
      return col.name || col.dbColumnName;
    }
  }
  return keyword;
};

const filterText = (item: QueryAiFilter, tables: QueryAiTable[]) => {
  const sign = filter.getSignByType(item.operator);
  const value = (item.value || "").split(filter.valuesSplit()).join(" ~ ");
  return [filterLabel(tables, item.keyword), sign || item.operator, value]
    .filter((part) => part)
    .join(" ");
};

export const queryAiMode = (query: Block.Query) => {
  if (query.type === "expression") {
    return "expression";
  }
  return query.queryMode === "table" ? "table" : "metric";
};

export const buildQueryAiTables = (
  dsItem: Db.DbSourceItem | undefined,
  dbItem: Db.DbItem | undefined,
): QueryAiTable[] => {
  if (!dsItem) {
    return [];
  }
  return (dsItem.tables || []).map((table) => {
    const dbTable = dbItem?.tables?.find((item) => item.id === table.dbTableId);
    return {
      id: table.id,
      name: table.name,
      columns: (table.columns || []).map((col) => {
        const dbCol = dbTable?.columns?.find((item) => item.id === col.dbColumnId);
        return {
          id: col.id,
          name: col.name,
          dbColumnName: dbCol?.name || col.name,
          colType: col.colType,
          dataType: dbCol?.dataType,
        };
      }),
    };
  });
};

export const buildQueryAiCurrent = (query: Block.Query) => {
  const mode = queryAiMode(query);
  if (mode === "expression") {
    return {
      expressionType: query.expressionConfig?.type,
      mathValue: query.expressionConfig?.mathValue,
      conditions: (query.expressionConfig?.conditionsValue || []).map((condition) => ({
        items: condition.items.map((item) => ({
          relation: item.relation,
          queryId: item.queryId,
          aggregation: item.aggregation,
          operator: item.operator,
          compareValue: item.compareValue,
        })),
        trueValue: condition.trueValue,
        falseValue: condition.falseValue,
      })),
    };
  }
  if (mode === "table") {
    return {
      dsTableId: query.dataConfig?.dsTableId,
      nameColId: query.tableConfig?.nameColId,
      valueColId: query.tableConfig?.valueColId,
      valueAgg: query.tableConfig?.valueAgg,
      groups: query.tableConfig?.groups || [],
      filters: (query.tableConfig?.filters || [])
        .filter((item) => item.keyword)
        .map((item) => ({
          keyword: item.keyword,
          operator: item.operator,
          value: item.value,
        })),
      orderBy: query.tableConfig?.orderBy || [],
      limit: query.tableConfig?.limit,
    };
  }
  return {
    dsTableId: query.dataConfig?.dsTableId,
    queryType: query.dataConfig?.queryType,
    interval: query.dataConfig?.interval,
    intervalUnit: query.dataConfig?.intervalUnit,
    filters: (query.dataConfig?.filters || [])
      .filter((item) => item.keyword)
      .map((item) => ({
        keyword: item.keyword,
        operator: item.operator,
        value: item.value,
      })),
    funcs: (query.dataConfig?.funcs || []).map((item) => ({
      funcId: item.funcId,
      type: item.type,
      dimensionsType: item.dimensionsType,
      dimensionIds: (item.dimensions || [])
        .map((dimension) => dimension.dsColumnId)
        .filter((id): id is string => !!id),
      value: item.value,
      otherValues: item.otherValues,
    })),
  };
};

export const applyGeneratedQuery = (
  query: Block.Query,
  generated: GeneratedQueryConfig,
): Block.Query => {
  if (generated.mode === "expression" && generated.expression) {
    return {
      ...query,
      type: "expression",
      expressionConfig: {
        type: generated.expression.type,
        mathValue: generated.expression.mathValue,
        conditionsValue: (generated.expression.conditions || []).map((condition) => ({
          id: basic.uuid(),
          items: condition.items.map((item) => ({
            id: basic.uuid(),
            relation: item.relation,
            queryId: item.queryId,
            aggregation: item.aggregation,
            operator: item.operator,
            compareValue: item.compareValue,
          })),
          trueValue: condition.trueValue,
          falseValue: condition.falseValue,
          trueValueAggregation: condition.trueValueAggregation,
          falseValueAggregation: condition.falseValueAggregation,
        })),
      },
    };
  }

  const filters = (generated.filters || []).map((item) => ({
    id: basic.uuid(),
    keyword: item.keyword,
    operator: item.operator,
    value: item.value,
  }));
  const safeFilters =
    filters.length > 0 ? filters : [{ id: basic.uuid(), operator: "equal" }];
  const dsTableId = generated.dsTableId || query.dataConfig?.dsTableId || "";

  if (generated.mode === "table" && generated.table) {
    return {
      ...query,
      type: "query",
      queryMode: "table",
      dataConfig: {
        dsTableId,
        filters: query.dataConfig?.filters || [],
        funcs: query.dataConfig?.funcs || [],
        queryType: query.dataConfig?.queryType || "range",
        interval: query.dataConfig?.interval,
        intervalUnit: query.dataConfig?.intervalUnit,
      },
      tableConfig: {
        nameColId: generated.table.nameColId,
        valueColId: generated.table.valueColId,
        valueAgg: generated.table.valueAgg,
        groups: generated.table.groups || [],
        filters: safeFilters,
        orderBy: (generated.table.orderBy || []).map((item) => ({
          id: basic.uuid(),
          colId: item.colId,
          direction: item.direction,
        })),
        limit: generated.table.limit,
      },
    };
  }

  return {
    ...query,
    type: "query",
    queryMode: "metric",
    dataConfig: {
      dsTableId,
      filters: safeFilters,
      funcs: (generated.funcs || []).map((item) => ({
        id: basic.uuid(),
        funcId: item.funcId,
        type: item.type,
        dimensionsType: item.dimensionsType,
        dimensions: (item.dimensionIds || []).map((id) => ({
          id: basic.uuid(),
          dsColumnId: id,
        })),
        value: item.value,
        otherValues: item.otherValues,
      })),
      queryType: generated.queryType || query.dataConfig?.queryType || "range",
      interval: generated.interval ?? query.dataConfig?.interval,
      intervalUnit: generated.intervalUnit || query.dataConfig?.intervalUnit,
    },
  };
};

export const buildQueryAiPreview = (
  generated: GeneratedQueryConfig,
  tables: QueryAiTable[],
  text: (key: string) => string,
): QueryAiPreviewLine[] => {
  const lines: QueryAiPreviewLine[] = [];
  if (generated.summary) {
    lines.push({ label: text("query.ai.preview"), text: generated.summary });
  }
  const table = tables.find((item) => item.id === generated.dsTableId);
  if (table) {
    lines.push({ label: text("query.ai.table"), text: table.name });
  }
  if (generated.mode === "expression" && generated.expression) {
    const expression = generated.expression;
    if (expression.type === "math") {
      lines.push({
        label: text("query.ai.expression"),
        text: expression.mathValue || "",
      });
    } else {
      const conditionText = (expression.conditions || [])
        .map((condition) =>
          condition.items
            .map((item) => {
              const sign = filter.getSignByType(item.operator);
              return `${item.refId || item.queryId} ${item.aggregation} ${sign || item.operator} ${item.compareValue || ""}`.trim();
            })
            .join("; "),
        )
        .join(" | ");
      lines.push({ label: text("query.ai.expression"), text: conditionText });
    }
    return lines;
  }
  if (generated.mode === "table" && generated.table) {
    const tableConfig = generated.table;
    if (tableConfig.nameColId) {
      lines.push({
        label: text("query.ai.nameField"),
        text: columnName(tables, tableConfig.nameColId),
      });
    }
    if (tableConfig.valueColId || tableConfig.valueAgg) {
      lines.push({
        label: text("query.ai.valueField"),
        text: [
          columnName(tables, tableConfig.valueColId),
          tableConfig.valueAgg || text("query.ai.none"),
        ]
          .filter((item) => item)
          .join(" / "),
      });
    }
    if (tableConfig.groups?.length) {
      lines.push({
        label: text("query.ai.groups"),
        text: tableConfig.groups.map((id) => columnName(tables, id)).join(", "),
      });
    }
    if (tableConfig.limit) {
      lines.push({
        label: text("query.ai.limit"),
        text: String(tableConfig.limit),
      });
    }
    if (tableConfig.orderBy?.length) {
      lines.push({
        label: text("query.ai.orderBy"),
        text: tableConfig.orderBy
          .map(
            (item) =>
              `${columnName(tables, item.colId)} ${
                item.direction === "desc"
                  ? text("query.ai.desc")
                  : text("query.ai.asc")
              }`,
          )
          .join(", "),
      });
    }
  }
  if (generated.mode === "metric") {
    if (generated.queryType) {
      lines.push({
        label: text("query.ai.queryType"),
        text: generated.queryType,
      });
    }
    if (generated.funcs?.length) {
      lines.push({
        label: text("query.ai.funcs"),
        text: generated.funcs.map((item) => funcName(item, tables)).join(", "),
      });
    }
    if (generated.interval) {
      lines.push({
        label: text("query.ai.interval"),
        text: `${generated.interval}${generated.intervalUnit || ""}`,
      });
    }
  }
  if (generated.filters?.length) {
    lines.push({
      label: text("query.ai.filters"),
      text: generated.filters.map((item) => filterText(item, tables)).join("; "),
    });
  }
  return lines;
};

export default {
  queryAiMode,
  buildQueryAiTables,
  buildQueryAiCurrent,
  applyGeneratedQuery,
  buildQueryAiPreview,
};

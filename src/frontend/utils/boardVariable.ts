import filterUtil from "./filter";

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

// 多选在卡片里用内部分隔符保存，替换到文本和过滤条件时用逗号
const variableDisplayValue = (
  item: { control?: string },
  runtime: string,
) => {
  if (item.control === "multiSelect") {
    return String(runtime || "")
      .split(filterUtil.valuesSplit())
      .map((part) => part.trim())
      .filter((part) => part !== "")
      .join(",");
  }
  return runtime || "";
};

// 只替换完整的 $name，不把 $value 匹配进 $value2，也不展开替换结果里的 $
const replaceBoardVariables = (
  text: string,
  values: Record<string, string>,
) => {
  if (!text || text.indexOf("$") < 0) {
    return text || "";
  }
  return text.replace(
    /\$([A-Za-z_][A-Za-z0-9_]*)/g,
    (token, name: string) => {
      if (Object.prototype.hasOwnProperty.call(values, name)) {
        return values[name] ?? "";
      }
      return token;
    },
  );
};

// 同名变量以后出现的卡片为准；卡片上改过的值优先于默认值
const collectBoardVariableValues = (
  blocks: Block.Item[] | undefined,
  runtime?: Record<string, string>,
) => {
  const values: Record<string, string> = {};
  (blocks || []).forEach((block) => {
    if (block.type !== "variable") {
      return;
    }
    (block.options?.variable?.items || []).forEach((item) => {
      const name = String(item.name || "").trim();
      if (!NAME_RE.test(name)) {
        return;
      }
      if (runtime && Object.prototype.hasOwnProperty.call(runtime, name)) {
        values[name] = variableDisplayValue(item, runtime[name] || "");
      } else {
        values[name] = String(item.defaultValue || "");
      }
    });
  });
  return values;
};

const toMentionVars = (values: Record<string, string>): LogicFlow.VarItem[] => {
  return Object.keys(values).map((name) => ({
    id: name,
    name,
    dataType: "string",
  }));
};

// 维度值选项对应的去重查询。列名用数据库列，和通用过滤器一致
const resolveVariableDimensionQuery = (
  item: {
    optionSource?: string;
    dsSourceId?: string;
    dsTableId?: string;
    dsColumnId?: string;
  },
  dsItems?: Db.DbSourceItem[],
  dbItems?: Db.DbItem[],
) => {
  if (item.optionSource !== "dimension") {
    return undefined;
  }
  const dsItem = dsItems?.find((source) => source.id === item.dsSourceId);
  const dsTable = dsItem?.tables?.find((table) => table.id === item.dsTableId);
  const dsCol = dsTable?.columns?.find((col) => col.id === item.dsColumnId);
  const dbItem = dbItems?.find((db) => db.id === dsItem?.dbId);
  const dbTable = dbItem?.tables?.find((table) => table.id === dsTable?.dbTableId);
  const column = dbTable?.columns?.find((col) => col.id === dsCol?.dbColumnId);
  if (!dbItem?.id || !dbTable?.id || !column?.name) {
    return undefined;
  }
  return { dbId: dbItem.id, dbTableId: dbTable.id, column: column.name };
};

export {
  replaceBoardVariables,
  collectBoardVariableValues,
  toMentionVars,
  resolveVariableDimensionQuery,
};

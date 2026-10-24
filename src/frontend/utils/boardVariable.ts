import filterUtil from "./filter";

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

// 光标前正在输入的 $变量名。系统变量名可以是中文，所以不限英文字符
const VARIABLE_QUERY_RE = /\$([^\s$]*)$/;

// 变量名里不能有空白或 $，否则无法当成一个 $name 写入
const isTokenName = (name: string) => !!name && !/[\s$]/.test(name);

const isAsciiIdentCont = (ch?: string) => !!ch && /[A-Za-z0-9_]/.test(ch);

const isUnicodeIdentCont = (ch?: string) =>
  !!ch && /[\p{L}\p{N}_]/u.test(ch);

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

const stringifyVarValue = (val: unknown) => {
  if (val === undefined || val === null) {
    return "";
  }
  if (typeof val === "object") {
    return JSON.stringify(val);
  }
  return String(val);
};

// 长名字优先。英文变量后面不能再接字母数字下划线，避免 $value 吃进 $value2。
// 不回头展开替换结果里的 $
const replaceDollarNames = (
  text: string,
  values: Record<string, unknown>,
  consumeAmpersand: boolean,
) => {
  if (!text || text.indexOf("$") < 0) {
    return text || "";
  }
  const names = Object.keys(values)
    .filter((name) => isTokenName(name))
    .sort((a, b) => b.length - a.length);
  if (!names.length) {
    return text;
  }
  let result = "";
  for (let i = 0; i < text.length; ) {
    if (text[i] !== "$") {
      result += text[i];
      i += 1;
      continue;
    }
    const rest = text.slice(i + 1);
    const name = names.find((item) => {
      if (!rest.startsWith(item)) {
        return false;
      }
      const after = rest.slice(item.length);
      if (consumeAmpersand && after.startsWith("&")) {
        return true;
      }
      const next = after[0];
      if (NAME_RE.test(item)) {
        return !isAsciiIdentCont(next);
      }
      return !isUnicodeIdentCont(next);
    });
    if (!name) {
      result += "$";
      i += 1;
      continue;
    }
    const eatAmp =
      consumeAmpersand && rest.startsWith(`${name}&`) ? 1 : 0;
    result += stringifyVarValue(values[name]);
    i += 1 + name.length + eatAmp;
  }
  return result;
};

// 标题、过滤条件里的 $name。只替换完整变量名
const replaceBoardVariables = (
  text: string,
  values: Record<string, string>,
) => replaceDollarNames(text, values, false);

// 文本、Markdown、富文本里的 $name，以及结尾的 $name&
const replaceDollarTokens = (
  text: string,
  values?: Record<string, unknown>,
) => replaceDollarNames(text, values || {}, true);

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

const collectSystemVariableValues = (
  variables: { name?: string | null; value?: string | null }[] | undefined,
) => {
  const values: Record<string, string> = {};
  (variables || []).forEach((item) => {
    const name = String(item.name || "").trim();
    if (!isTokenName(name)) {
      return;
    }
    values[name] = String(item.value ?? "");
  });
  return values;
};

// 同名时保留卡片变量。系统变量接在后面，并打上标记
const toSystemMentionVars = (
  variables: { id?: string; name?: string | null }[] | undefined,
  usedNames: Set<string>,
): LogicFlow.VarItem[] => {
  const result: LogicFlow.VarItem[] = [];
  const seen = new Set(usedNames);
  (variables || []).forEach((item) => {
    const name = String(item.name || "").trim();
    if (!isTokenName(name) || seen.has(name)) {
      return;
    }
    seen.add(name);
    result.push({
      id: item.id || `system:${name}`,
      name,
      dataType: "string",
      system: true,
    });
  });
  return result;
};

// 维度值选项对应的去重查询。列名用数据库列，和通用过滤器一致
export function resolveVariableDimensionQuery(
  item: {
    optionSource?: string;
    dsSourceId?: string;
    dsTableId?: string;
    dsColumnId?: string;
  },
  dsItems?: Db.DbSourceItem[],
  dbItems?: Db.DbItem[],
) {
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
}

export {
  VARIABLE_QUERY_RE,
  replaceBoardVariables,
  replaceDollarTokens,
  collectBoardVariableValues,
  collectSystemVariableValues,
  toMentionVars,
  toSystemMentionVars,
};

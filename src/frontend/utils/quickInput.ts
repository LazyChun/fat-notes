/*
 * @Description: 快捷输入解析与上下文提示引擎
 *   语法: $卡片类型:数据源-指标{agg:avg groupBy:cat,dog filters:{cat=tom} title:名称 bgColor:#fff padding:8}
 *   - 不带 $ 的文本 => Markdown 卡片
 *   - $卡片类型 => 对应类型卡片(默认配置)
 *   - $卡片类型:数据源-指标{...} => 带简易查询条件的卡片
 *   - 通用样式: title/name(卡片标题) bgColor(背景颜色) padding(内边距) theme(色彩主题)
 *   - 热力图: graphType(basic/calendar)
 *   - 雷达图: graphType(basic/aqi)
 */
import { BlockType, FUNC_TYPES } from "enums";
import boardUtils from "./board";
import blockUtils from "./block";
import basic from "./basic";
import { matchPinyin } from "./pinyinMatch";

// 快捷输入建议项
export interface QuickInputSuggestion {
  // 建议类型
  kind:
    | "blockType"
    | "dsSource"
    | "dsTable"
    | "keyword"
    | "aggFunc"
    | "dimension"
    | "filterCol"
    | "styleValue";
  // 展示文本
  label: string;
  // 插入文本
  insertText: string;
  // 替换起始下标(含)
  replaceFrom: number;
  // 替换结束下标(不含)
  replaceTo: number;
  // 描述
  description?: string;
  // 颜色色块(背景颜色建议时展示)
  color?: string;
}

// 快捷输入上下文(由组件注入)
export interface QuickInputContext {
  i18nText: (key: string, values?: Record<string, string | number>) => string;
  dsSources: Db.DbSourceItem[];
}

// 解析结果
export interface QuickInputParseResult {
  // 是否是 $ 命令
  isCommand: boolean;
  // 匹配到的卡片类型
  blockType?: string;
  // 卡片类型展示名
  blockTypeName?: string;
  // 数据源id
  dbSourceId?: string;
  // 指标实体表id
  dsTableId?: string;
  // 聚合函数id
  aggFuncId?: string;
  // groupBy 维度 dsColumnId 列表
  groupByColIds?: string[];
  // 过滤条件
  filters?: Block.Filter[];
  // 卡片标题（协议字段 title）
  name?: string;
  // 卡片背景颜色
  bgColor?: string;
  // 卡片内边距
  padding?: number;
  // 图表色彩主题（协议字段 commonOptions.theme）
  graphTheme?: string;
  // 图形类型（heat/radar 的 options.graphType）
  graphType?: string;
  // 纯文本内容(非命令时)
  plainText?: string;
  // 错误信息
  error?: string;
}

// 归一化匹配文本
const normalize = (text?: string) =>
  String(text || "")
    .trim()
    .toLowerCase();

// 获取卡片类型展示名
const getBlockTypeDisplayName = (
  item: Block.BlockTypeItem,
  i18nText: (key: string, values?: Record<string, string | number>) => string,
) => {
  const translated = i18nText(item.name);
  if (translated && translated !== item.name) {
    return translated;
  }
  // react-intl 缺失翻译时返回 id 本身：
  // name 形如 i18n key（含"."）时用类型id兜底；
  // 插件注册的 name 已是本地化展示文本（如"趋势图"），直接作为展示名，
  // 保证 $趋势图 等快捷输入可按展示名匹配插件卡片
  if (!item.name || item.name.includes(".")) {
    return item.type;
  }
  return item.name;
};

// 卡片类型选项(带展示名)
interface BlockTypeOption {
  item: Block.BlockTypeItem;
  displayName: string;
}

// 获取全部可选卡片类型(过滤掉不适合快捷创建的布局/系统类型)
const QUICK_INPUT_EXCLUDE_TYPES: string[] = [
  BlockType.add,
  BlockType.mainPanel,
  BlockType.secondaryPanel,
  BlockType.primarySidebar,
  BlockType.statusBar,
  BlockType.menuBar,
  BlockType.functionRender,
];

const getBlockTypeOptions = (
  i18nText: (key: string, values?: Record<string, string | number>) => string,
): BlockTypeOption[] => {
  return boardUtils
    .getBlockTypes()
    .filter((item) => !QUICK_INPUT_EXCLUDE_TYPES.includes(item.type))
    .map((item) => ({
      item,
      displayName: getBlockTypeDisplayName(item, i18nText),
    }));
};

// 模糊匹配（双向包含，兼容"趋势图"匹配"趋势"的场景；并支持拼音/首字母）
const fuzzyMatch = (candidate: string, prefix: string) => {
  const c = normalize(candidate);
  const p = normalize(prefix);
  if (!p) return true;
  // 查询包含完整候选名（如输入「趋势图」命中「趋势」）。空候选会被任意查询包含，不能放行。
  if (c.includes(p) || (c.length > 0 && p.includes(c))) return true;
  return matchPinyin(candidate, prefix);
};

// 精确匹配
const exactMatch = (candidate: string, text: string) => {
  const c = normalize(candidate);
  const p = normalize(text);
  if (!p) return false;
  return c === p;
};

// 按展示名/类型id匹配卡片类型
const matchBlockType = (
  text: string,
  i18nText: (key: string, values?: Record<string, string | number>) => string,
): BlockTypeOption | undefined => {
  const options = getBlockTypeOptions(i18nText);
  const target = normalize(text);
  if (!target) return undefined;
  // 精确匹配优先
  const exact = options.find(
    (opt) =>
      normalize(opt.displayName) === target ||
      normalize(opt.item.type) === target ||
      normalize(opt.item.id) === target,
  );
  if (exact) return exact;
  // 包含匹配（双向）
  return options.find(
    (opt) =>
      fuzzyMatch(opt.displayName, target) || fuzzyMatch(opt.item.type, target),
  );
};

// 解析头部 $类型:数据源-指标 返回各段原始文本
interface HeaderParts {
  typeText: string;
  // 查询段原文（不含花括号配置）
  queryText?: string;
  dsText?: string;
  tableText?: string;
  // 配置段原文（最外层 {} 内）
  confText?: string;
}

const splitInput = (input: string): HeaderParts => {
  const body = input.trim().slice(1); // 去掉 $
  // 找最外层配置段起点（第一个 {）
  const confStart = body.indexOf("{");
  const header = confStart >= 0 ? body.slice(0, confStart) : body;
  const confText =
    confStart >= 0
      ? body.slice(confStart + 1, body.endsWith("}") ? -1 : undefined)
      : undefined;

  const colonIdx = header.indexOf(":");
  const typeText = (colonIdx >= 0 ? header.slice(0, colonIdx) : header).trim();
  const queryText =
    colonIdx >= 0 ? header.slice(colonIdx + 1).trim() : undefined;

  let dsText: string | undefined;
  let tableText: string | undefined;
  if (queryText !== undefined) {
    const dashIdx = queryText.indexOf("-");
    if (dashIdx >= 0) {
      dsText = queryText.slice(0, dashIdx).trim();
      tableText = queryText.slice(dashIdx + 1).trim();
    } else {
      dsText = queryText.trim();
    }
  }
  return { typeText, queryText, dsText, tableText, confText };
};

// 匹配数据源
const matchDsSource = (
  text: string,
  dsSources: Db.DbSourceItem[],
): Db.DbSourceItem | undefined => {
  const target = normalize(text);
  if (!target) return undefined;
  return (
    dsSources.find((s) => exactMatch(s.name, target)) ||
    dsSources.find((s) => fuzzyMatch(s.name, target))
  );
};

// 匹配指标实体表
const matchDsTable = (
  text: string,
  dsItem: Db.DbSourceItem,
): Db.DbsTable | undefined => {
  const target = normalize(text);
  if (!target) return undefined;
  const tables = dsItem.tables || [];
  return (
    tables.find((t) => exactMatch(t.name, target)) ||
    tables.find((t) => fuzzyMatch(t.name, target))
  );
};

// 匹配聚合函数
const AGG_FUNCS =
  FUNC_TYPES.find((t) => t.type === "aggregate")?.children || [];

const matchAggFunc = (text: string) => {
  const target = normalize(text);
  if (!target) return undefined;
  return AGG_FUNCS.find(
    (f) => normalize(f.funcId) === target || normalize(f.name) === target,
  );
};

// 匹配维度列
const matchDimensionCol = (
  text: string,
  dsTable: Db.DbsTable,
): Db.DbsColumn | undefined => {
  const target = normalize(text);
  if (!target) return undefined;
  const dims = (dsTable.columns || []).filter((c) => c.colType === "dimension");
  return (
    dims.find((c) => normalize(c.name) === target) ||
    dims.find((c) => matchPinyin(c.name, text))
  );
};

// ---------------- 样式属性配置 ----------------

// 推荐卡片背景颜色
const RECOMMENDED_BG_COLORS: string[] = [
  "#ffffff",
  "#ffffff00",
  "#f6f8fa",
  "#e6f4ff",
  "#f6ffed",
  "#fff7e6",
  "#fff1f0",
  "#1f1f1f",
];

// 推荐卡片内边距
const RECOMMENDED_PADDINGS: number[] = [0, 4, 8, 16, 24];

// 图表色彩主题选项（对应 commonOptions.theme）
const GRAPH_THEME_OPTIONS = ["classic", "cold", "hot"];

// 热力图图形类型
const HEAT_GRAPH_TYPE_OPTIONS = ["basic", "calendar"];

// 雷达图图形类型
const RADAR_GRAPH_TYPE_OPTIONS = ["basic", "aqi"];

/**
 * 按卡片类型返回 graphType 可选值
 */
const getGraphTypeOptions = (blockType?: string): string[] => {
  if (blockType === BlockType.heat) return HEAT_GRAPH_TYPE_OPTIONS;
  if (blockType === BlockType.radar) return RADAR_GRAPH_TYPE_OPTIONS;
  return [];
};

/**
 * graphType 建议项的国际化文案 key
 */
const getGraphTypeI18nKey = (blockType: string, value: string) => {
  if (blockType === BlockType.heat) {
    return `block.heat.display.graphType.${value}`;
  }
  if (blockType === BlockType.radar) {
    return `block.radar.display.graphType.${value}`;
  }
  return value;
};

// 校验背景颜色(#rgb/#rgba/#rrggbb/#rrggbbaa)
const isValidBgColor = (text: string) =>
  /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(text.trim());

// 校验内边距(0-100 的整数)
const isValidPadding = (text: string) => {
  if (!/^\d+$/.test(text.trim())) return false;
  const num = Number(text.trim());
  return num >= 0 && num <= 100;
};

// 解析配置段（空格分隔的 token，filters:{...} 内部不拆）
const tokenizeConf = (confText: string): string[] => {
  const tokens: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of confText) {
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (current) tokens.push(current);
  return tokens;
};

// 完整解析输入
const parseQuickInput = (
  input: string,
  ctx: QuickInputContext,
): QuickInputParseResult => {
  const trimmed = input.trim();
  if (!trimmed.startsWith("$")) {
    return { isCommand: false, plainText: input };
  }

  const parts = splitInput(trimmed);
  const result: QuickInputParseResult = { isCommand: true };

  // 1. 卡片类型
  const typeOpt = matchBlockType(parts.typeText, ctx.i18nText);
  if (!typeOpt) {
    result.error = ctx.i18nText("block.quickInput.error.unknownType", {
      text: parts.typeText,
    });
    return result;
  }
  result.blockType = typeOpt.item.type;
  result.blockTypeName = typeOpt.displayName;

  // 2. 数据源与指标
  if (parts.dsText) {
    const dsItem = matchDsSource(parts.dsText, ctx.dsSources);
    if (!dsItem) {
      result.error = ctx.i18nText("block.quickInput.error.unknownDs", {
        text: parts.dsText,
      });
      return result;
    }
    result.dbSourceId = dsItem.id;

    if (parts.tableText) {
      const dsTable = matchDsTable(parts.tableText, dsItem);
      if (!dsTable) {
        result.error = ctx.i18nText("block.quickInput.error.unknownTable", {
          text: parts.tableText,
        });
        return result;
      }
      result.dsTableId = dsTable.id;
    }
  }

  // 3. 配置段
  if (parts.confText) {
    // 数据源/指标仅 agg、groupBy、filters 等查询类配置需要，样式类配置不强制
    const dsItem = result.dbSourceId
      ? ctx.dsSources.find((s) => s.id === result.dbSourceId)
      : undefined;
    const dsTable =
      dsItem && result.dsTableId
        ? dsItem.tables?.find((t) => t.id === result.dsTableId)
        : undefined;
    // 查询类配置前置校验
    const requireQuery = (): boolean => {
      if (!result.dbSourceId || !result.dsTableId) {
        result.error = ctx.i18nText("block.quickInput.error.needQuery");
        return false;
      }
      if (!dsItem || !dsTable) {
        result.error = ctx.i18nText("block.quickInput.error.queryFailed");
        return false;
      }
      return true;
    };

    const tokens = tokenizeConf(parts.confText);
    const groupByColIds: string[] = [];
    const filters: Block.Filter[] = [];

    for (const token of tokens) {
      if (token.startsWith("title:") || token.startsWith("name:")) {
        const name = token.slice(token.indexOf(":") + 1).trim();
        if (!name) {
          result.error = ctx.i18nText("block.quickInput.error.invalidName", {
            text: token,
          });
          return result;
        }
        result.name = name;
      } else if (token.startsWith("bgColor:")) {
        const color = token.slice(8).trim();
        if (!isValidBgColor(color)) {
          result.error = ctx.i18nText("block.quickInput.error.invalidColor", {
            text: color,
          });
          return result;
        }
        result.bgColor = color;
      } else if (token.startsWith("padding:")) {
        const paddingText = token.slice(8).trim();
        if (!isValidPadding(paddingText)) {
          result.error = ctx.i18nText("block.quickInput.error.invalidPadding", {
            text: paddingText,
          });
          return result;
        }
        result.padding = Number(paddingText);
      } else if (token.startsWith("theme:")) {
        const theme = token.slice(6).trim();
        if (!GRAPH_THEME_OPTIONS.includes(normalize(theme))) {
          result.error = ctx.i18nText("block.quickInput.error.invalidTheme", {
            text: theme,
          });
          return result;
        }
        result.graphTheme = normalize(theme);
      } else if (token.startsWith("graphType:")) {
        const gType = token.slice(10).trim();
        const options = getGraphTypeOptions(result.blockType);
        if (!options.length) {
          result.error = ctx.i18nText(
            "block.quickInput.error.styleNotSupport",
            {
              text: "graphType",
            },
          );
          return result;
        }
        if (!options.includes(normalize(gType))) {
          result.error = ctx.i18nText(
            "block.quickInput.error.invalidGraphType",
            { text: gType },
          );
          return result;
        }
        result.graphType = normalize(gType);
      } else if (token.startsWith("agg:")) {
        if (!requireQuery()) return result;
        const funcItem = matchAggFunc(token.slice(4));
        if (!funcItem) {
          result.error = ctx.i18nText("block.quickInput.error.unknownAgg", {
            text: token.slice(4),
          });
          return result;
        }
        result.aggFuncId = funcItem.funcId;
      } else if (token.startsWith("groupBy:")) {
        if (!requireQuery()) return result;
        const names = token
          .slice(8)
          .split(",")
          .map((n) => n.trim())
          .filter((n) => n);
        for (const name of names) {
          const col = matchDimensionCol(name, dsTable!);
          if (!col) {
            result.error = ctx.i18nText("block.quickInput.error.unknownDim", {
              text: name,
            });
            return result;
          }
          groupByColIds.push(col.id);
        }
      } else if (token.startsWith("filters:{")) {
        if (!requireQuery()) return result;
        const inner = token.slice(
          "filters:{".length,
          token.endsWith("}") ? -1 : undefined,
        );
        const pairs = inner
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p);
        for (const pair of pairs) {
          const eqIdx = pair.indexOf("=");
          if (eqIdx < 0) {
            result.error = ctx.i18nText("block.quickInput.error.filterFormat", {
              text: pair,
            });
            return result;
          }
          const colName = pair.slice(0, eqIdx).trim();
          const value = pair.slice(eqIdx + 1).trim();
          const col = (dsTable!.columns || []).find(
            (c) => normalize(c.name) === normalize(colName),
          );
          if (!col) {
            result.error = ctx.i18nText(
              "block.quickInput.error.unknownFilterCol",
              { text: colName },
            );
            return result;
          }
          filters.push({
            id: basic.uuid(),
            keyword: col.name,
            operator: "equal",
            value,
          });
        }
      } else if (token) {
        result.error = ctx.i18nText("block.quickInput.error.unknownConf", {
          text: token,
        });
        return result;
      }
    }

    if (groupByColIds.length) {
      result.groupByColIds = groupByColIds;
    }
    if (filters.length) {
      result.filters = filters;
    }
  }

  return result;
};

/**
 * 由解析结果构建新卡片（commonOptions / options / title）
 */
const buildBlockFromParse = (
  parse: QuickInputParseResult,
  params: {
    boardId: string;
    layout: Block.GridLayout;
  },
): Block.Item | null => {
  const { boardId, layout } = params;
  const type = parse.isCommand ? parse.blockType : BlockType.markdown;
  if (!type) return null;

  const newItem = blockUtils.createNewBlock(layout, type, boardId);

  // 预填充编辑抽屉各配置面板会自动补全的默认项，避免首次点编辑时多个面板
  // 连环 dispatch 重建预览图导致页面卡顿
  const firstQuery = newItem.reqParams.queries[0];
  if (firstQuery?.dataConfig && !firstQuery.dataConfig.filters?.length) {
    firstQuery.dataConfig.filters = [{ id: basic.uuid(), operator: "equal" }];
  }
  newItem.commonOptions = {
    ...newItem.commonOptions,
    queryFormats: newItem.reqParams.queries.map((q) => ({
      queryId: q.id,
      autoCarryOverOfUnits: true,
      enUnit: true,
    })),
    border: newItem.commonOptions.border?.length
      ? newItem.commonOptions.border
      : [{ id: basic.uuid(), position: "all", color: "#ccccdc12", width: 1 }],
  };
  if (type === BlockType.radar && newItem.options.radar) {
    newItem.options.radar.maxValues = newItem.reqParams.queries.map((q) => ({
      queryId: q.id,
    }));
  }

  // 纯文本 => Markdown 内容
  if (!parse.isCommand) {
    newItem.options = {
      ...newItem.options,
      markdown: {
        ...newItem.options.markdown,
        content: parse.plainText || "",
      },
    };
    return newItem;
  }

  // 命令卡片标题
  newItem.title = parse.name || parse.blockTypeName;
  newItem.showTitle = true;

  // 公共样式：背景颜色 / 内边距 / 色彩主题
  if (parse.bgColor || parse.padding !== undefined || parse.graphTheme) {
    newItem.commonOptions = {
      ...newItem.commonOptions,
      ...(parse.bgColor ? { bgColor: parse.bgColor } : {}),
      ...(parse.padding !== undefined
        ? { padding: { all: parse.padding } }
        : {}),
      ...(parse.graphTheme ? { theme: parse.graphTheme } : {}),
    };
  }

  // 热力图 graphType
  if (parse.graphType && type === BlockType.heat && newItem.options.heat) {
    newItem.options.heat.graphType = parse.graphType;
  }

  // 雷达图 graphType
  if (parse.graphType && type === BlockType.radar && newItem.options.radar) {
    newItem.options.radar.graphType = parse.graphType;
  }

  // 查询配置
  if (parse.dbSourceId && parse.dsTableId) {
    const query = newItem.reqParams.queries[0];
    query.dbSource = parse.dbSourceId;
    if (query.dataConfig) {
      query.dataConfig.dsTableId = parse.dsTableId;
      if (parse.aggFuncId || parse.groupByColIds?.length) {
        query.dataConfig.funcs = [
          {
            id: basic.uuid(),
            funcId: parse.aggFuncId || "avg",
            type: "aggregate",
            dimensionsType: parse.groupByColIds?.length ? "custom" : "none",
            dimensions: (parse.groupByColIds || []).map((colId) => ({
              id: basic.uuid(),
              dsColumnId: colId,
            })),
          },
        ];
        query.dataConfig.groups = parse.groupByColIds;
      }
      if (parse.filters?.length) {
        query.dataConfig.filters = parse.filters;
      }
    }
  }

  return newItem;
};

// ---------------- 提示引擎 ----------------

// 计算当前输入应展示的建议
const getSuggestions = (
  input: string,
  cursorPos: number,
  ctx: QuickInputContext,
): QuickInputSuggestion[] => {
  const before = input.slice(0, cursorPos);
  const trimmedStart = before.trimStart();
  // 仅当以 $ 开头时进入命令模式
  if (!trimmedStart.startsWith("$")) {
    return [];
  }
  const dollarOffset = before.indexOf("$");

  // 光标前的配置段深度（>0 表示在最外层 {} 内）
  const firstBrace = before.indexOf("{", dollarOffset);
  const inConf = firstBrace >= 0;

  if (!inConf) {
    return getHeaderSuggestions(before, dollarOffset, ctx);
  }

  // 最外层 {} 已闭合（出现反括号 } 且光标在其后）=> 不再提示，Enter 直接提交
  let confDepth = 0;
  for (let i = firstBrace; i < before.length; i++) {
    const ch = before[i];
    if (ch === "{") confDepth++;
    else if (ch === "}") confDepth--;
    if (confDepth === 0) return [];
  }

  return getConfSuggestions(input, before, firstBrace, ctx);
};

// 头部提示：$类型 / :数据源 / -指标
const getHeaderSuggestions = (
  before: string,
  dollarOffset: number,
  ctx: QuickInputContext,
): QuickInputSuggestion[] => {
  const headerText = before.slice(dollarOffset + 1);
  const colonIdx = headerText.indexOf(":");

  // 1. 输入卡片类型阶段（尚未输入 : ）
  if (colonIdx < 0) {
    const prefix = headerText.trim();
    const replaceFrom = before.length - prefix.length;
    const options = getBlockTypeOptions(ctx.i18nText);
    // 已完整输入某类型 => 隐藏建议，Enter 直接提交
    const exactHit = options.some(
      (opt) =>
        exactMatch(opt.displayName, prefix) ||
        exactMatch(opt.item.type, prefix),
    );
    if (exactHit) return [];
    return options
      .filter(
        (opt) =>
          fuzzyMatch(opt.displayName, prefix) ||
          fuzzyMatch(opt.item.type, prefix),
      )
      .map((opt) => ({
        kind: "blockType" as const,
        label: opt.displayName,
        insertText: opt.displayName,
        replaceFrom,
        replaceTo: before.length,
        description: opt.item.type,
      }));
  }

  // 2. 输入 数据源-指标 阶段
  const queryText = headerText.slice(colonIdx + 1);
  const dashIdx = queryText.indexOf("-");
  if (dashIdx < 0) {
    // 数据源
    const prefix = queryText.trim();
    const replaceFrom = before.length - prefix.length;
    // 已完整输入某数据源 => 隐藏建议
    if (ctx.dsSources.some((s) => exactMatch(s.name, prefix))) return [];
    return ctx.dsSources
      .filter((s) => fuzzyMatch(s.name, prefix))
      .map((s) => ({
        kind: "dsSource" as const,
        label: s.name,
        // 选中后自动补 - 进入指标输入
        insertText: `${s.name}-`,
        replaceFrom,
        replaceTo: before.length,
        description: ctx.i18nText("block.quickInput.suggestion.tableCount", {
          count: s.tables?.length || 0,
        }),
      }));
  }

  // 3. 指标（需先解析数据源）
  const dsText = queryText.slice(0, dashIdx).trim();
  const metricPrefix = queryText.slice(dashIdx + 1).trim();
  const replaceFrom = before.length - metricPrefix.length;
  const dsItem = matchDsSource(dsText, ctx.dsSources);
  if (!dsItem) {
    return [];
  }
  // 已完整输入某指标 => 隐藏建议
  if ((dsItem.tables || []).some((t) => exactMatch(t.name, metricPrefix))) {
    return [];
  }
  return (dsItem.tables || [])
    .filter((t) => fuzzyMatch(t.name, metricPrefix))
    .map((t) => ({
      kind: "dsTable" as const,
      label: t.name,
      // 选中后自动补 { 进入配置输入
      insertText: `${t.name}{`,
      replaceFrom,
      replaceTo: before.length,
      description: ctx.i18nText("block.quickInput.suggestion.metric"),
    }));
};

// 配置段提示：agg / groupBy / filters
const getConfSuggestions = (
  input: string,
  before: string,
  confStart: number,
  ctx: QuickInputContext,
): QuickInputSuggestion[] => {
  // 光标前的配置段内容
  const confBefore = before.slice(confStart + 1);
  // 计算嵌套深度与当前 token（depth 1 为最外层）
  // 仅按 depth1 空格拆分；逗号交由各关键字分支自行处理（groupBy 多值 / filters 多条件）
  let depth = 1;
  let lastSplitIdx = 0;
  for (let i = 0; i < confBefore.length; i++) {
    const ch = confBefore[i];
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    else if (/\s/.test(ch) && depth === 1) lastSplitIdx = i + 1;
  }
  const token = confBefore.slice(lastSplitIdx).trim();
  const replaceFrom = before.length - token.length;

  // 解析头部获取 数据源/指标（供 groupBy、filters 提示）
  const parts = splitInput(input.slice(input.indexOf("$")));
  const dsItem = parts.dsText
    ? matchDsSource(parts.dsText, ctx.dsSources)
    : undefined;
  const dsTable =
    dsItem && parts.tableText
      ? matchDsTable(parts.tableText, dsItem)
      : undefined;
  // 卡片类型（供样式属性提示）
  const blockType = matchBlockType(parts.typeText, ctx.i18nText)?.item.type;

  // filters:{...} 内部
  const filtersMatch = confBefore.match(/filters:\{([\s\S]*)$/);
  if (filtersMatch && depth >= 2) {
    if (!dsTable) return [];
    // filters:{ 之后的内容，按逗号取最后一个条件片段
    const innerText = filtersMatch[1];
    const lastComma = innerText.lastIndexOf(",");
    const pairToken = (
      lastComma >= 0 ? innerText.slice(lastComma + 1) : innerText
    ).trim();
    if (pairToken.includes("=")) {
      // 值自由输入，不提示
      return [];
    }
    const from = before.length - pairToken.length;
    return (dsTable.columns || [])
      .filter((c) => fuzzyMatch(c.name, pairToken))
      .map((c) => ({
        kind: "filterCol" as const,
        label: c.name,
        insertText: `${c.name}=`,
        replaceFrom: from,
        replaceTo: before.length,
        description:
          c.colType === "metric"
            ? ctx.i18nText("block.quickInput.suggestion.metricCol")
            : ctx.i18nText("block.quickInput.suggestion.dimCol"),
      }));
  }

  // agg: 提示聚合函数
  if (token.startsWith("agg:")) {
    const prefix = token.slice(4);
    const from = before.length - prefix.length;
    // 已完整输入某函数 => 隐藏建议
    if (
      AGG_FUNCS.some(
        (f) => exactMatch(f.funcId, prefix) || exactMatch(f.name, prefix),
      )
    ) {
      return [];
    }
    return AGG_FUNCS.filter(
      (f) => fuzzyMatch(f.funcId, prefix) || fuzzyMatch(f.name, prefix),
    ).map((f) => ({
      kind: "aggFunc" as const,
      label: f.funcId,
      insertText: f.funcId,
      replaceFrom: from,
      replaceTo: before.length,
      description: f.name,
    }));
  }

  // groupBy: 提示维度列
  if (token.startsWith("groupBy:")) {
    if (!dsTable) return [];
    const dimsText = token.slice(8);
    const lastComma = dimsText.lastIndexOf(",");
    const prefix =
      lastComma >= 0 ? dimsText.slice(lastComma + 1).trim() : dimsText;
    const from = before.length - prefix.length;
    const dims = (dsTable.columns || []).filter(
      (c) => c.colType === "dimension",
    );
    // 已完整输入某维度 => 隐藏建议
    if (dims.some((c) => exactMatch(c.name, prefix))) return [];
    return dims
      .filter((c) => fuzzyMatch(c.name, prefix))
      .map((c) => ({
        kind: "dimension" as const,
        label: c.name,
        insertText: c.name,
        replaceFrom: from,
        replaceTo: before.length,
        description: ctx.i18nText("block.quickInput.suggestion.dimension"),
      }));
  }

  // title: / name: 卡片标题自由输入，不提示
  if (token.startsWith("title:") || token.startsWith("name:")) {
    return [];
  }

  // bgColor: 推荐背景颜色
  if (token.startsWith("bgColor:")) {
    const prefix = token.slice(8);
    const from = before.length - prefix.length;
    // 已完整输入某颜色 => 隐藏建议
    if (RECOMMENDED_BG_COLORS.some((c) => exactMatch(c, prefix))) return [];
    return RECOMMENDED_BG_COLORS.filter((c) => fuzzyMatch(c, prefix)).map(
      (c) => ({
        kind: "styleValue" as const,
        label: c,
        insertText: c,
        replaceFrom: from,
        replaceTo: before.length,
        color: c,
        description: ctx.i18nText("block.quickInput.suggestion.bgColor"),
      }),
    );
  }

  // padding: 推荐内边距
  if (token.startsWith("padding:")) {
    const prefix = token.slice(8).trim();
    const from = before.length - (token.length - 8);
    return RECOMMENDED_PADDINGS.filter((p) => String(p).startsWith(prefix)).map(
      (p) => ({
        kind: "styleValue" as const,
        label: String(p),
        insertText: String(p),
        replaceFrom: from,
        replaceTo: before.length,
        description: ctx.i18nText("block.quickInput.suggestion.padding"),
      }),
    );
  }

  // theme: 图表色彩主题
  if (token.startsWith("theme:")) {
    const prefix = token.slice(6);
    const from = before.length - prefix.length;
    // 已完整输入某主题 => 隐藏建议
    if (GRAPH_THEME_OPTIONS.some((t) => exactMatch(t, prefix))) return [];
    return GRAPH_THEME_OPTIONS.filter((t) => fuzzyMatch(t, prefix)).map(
      (t) => ({
        kind: "styleValue" as const,
        label: t,
        insertText: t,
        replaceFrom: from,
        replaceTo: before.length,
        description: t,
      }),
    );
  }

  // graphType: 按卡片类型提示
  if (token.startsWith("graphType:")) {
    const typeOptions = getGraphTypeOptions(blockType);
    if (!typeOptions.length) return [];
    const prefix = token.slice(10);
    const from = before.length - prefix.length;
    if (typeOptions.some((t) => exactMatch(t, prefix))) return [];
    return typeOptions
      .filter((t) => fuzzyMatch(t, prefix))
      .map((t) => ({
        kind: "styleValue" as const,
        label: t,
        insertText: t,
        replaceFrom: from,
        replaceTo: before.length,
        description: ctx.i18nText(getGraphTypeI18nKey(blockType || "", t)),
      }));
  }

  // 默认：提示关键字
  const KEYWORDS: { key: string; insert: string; description: string }[] = [
    {
      key: "agg:",
      insert: "agg:",
      description: ctx.i18nText("block.quickInput.keyword.agg"),
    },
    {
      key: "groupBy:",
      insert: "groupBy:",
      description: ctx.i18nText("block.quickInput.keyword.groupBy"),
    },
    {
      key: "filters:{",
      insert: "filters:{",
      description: ctx.i18nText("block.quickInput.keyword.filters"),
    },
    {
      key: "title:",
      insert: "title:",
      description: ctx.i18nText("block.quickInput.keyword.name"),
    },
    {
      key: "bgColor:",
      insert: "bgColor:",
      description: ctx.i18nText("block.quickInput.keyword.bgColor"),
    },
    {
      key: "padding:",
      insert: "padding:",
      description: ctx.i18nText("block.quickInput.keyword.padding"),
    },
    {
      key: "theme:",
      insert: "theme:",
      description: ctx.i18nText("block.quickInput.keyword.theme"),
    },
  ];
  if (getGraphTypeOptions(blockType).length) {
    KEYWORDS.push({
      key: "graphType:",
      insert: "graphType:",
      description: ctx.i18nText("block.quickInput.keyword.graphType"),
    });
  }
  return KEYWORDS.filter((k) => fuzzyMatch(k.key, token)).map((k) => ({
    kind: "keyword" as const,
    label: k.key.replace(/[:{]/g, ""),
    insertText: k.insert,
    replaceFrom,
    replaceTo: before.length,
    description: k.description,
  }));
};

export default {
  parseQuickInput,
  buildBlockFromParse,
  getSuggestions,
  getBlockTypeOptions,
};

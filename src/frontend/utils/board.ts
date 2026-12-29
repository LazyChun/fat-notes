/*
 * @Author: lazychun
 * @Date: 2026-09-14 22:40:43
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-10-02 18:31:24
 */
import { chunk, pick, uniq } from "lodash";
import { BlockType, DEFAULT_BLOCK_SIZE, IconType } from "enums";
import { getAllBlockTypes, getBlockType } from "@/pluginSdk/registry";
// 新增卡片id
const ADD_CARD_ID = "ADD_CARD_ID";

const BOARD_EDIT_KEYS = ["id", "name", "type", "blocks"];

// 图表分类排序对齐原 fat-notes：
// 时序(0) 数值(1) 列表(2) 分布(3) 饼图(4) 排行(5) 蜂窝(6) 仪表(7) K线(8) 雷达(9) 热力图(10)
// 其中 0-3、5-7 由 fat-charts 插件注册时传入 index
// 内置饼图占据占比(4)位，折线图(11)排在插件图之后
const SYS_BLOCK_TYPES: Block.BlockTypeItem[] = [
  {
    id: "table",
    type: BlockType.table,
    name: "block.name.table",
    iconUrl: "",
    iconType: IconType.BLOCK_TABLE,
    category: "chart",
    index: 2,
  },
  {
    id: "pie",
    type: BlockType.pie,
    name: "block.name.pie",
    iconUrl: "",
    iconType: IconType.BLOCK_PIE,
    category: "chart",
    index: 4,
  },
  {
    id: "line",
    type: BlockType.line,
    name: "block.name.line",
    iconUrl: "",
    iconType: IconType.BLOCK_LINE,
    category: "chart",
    index: 1,
  },
  {
    id: "candlestick",
    type: BlockType.candlestick,
    name: "block.name.candlestick",
    iconUrl: "",
    iconType: IconType.BLOCK_CANDLE,
    category: "chart",
    index: 8,
  },
  {
    id: "radar",
    type: BlockType.radar,
    name: "block.name.radar",
    iconUrl: "",
    iconType: IconType.BLOCK_RADAR,
    category: "chart",
    index: 9,
  },
  {
    id: "heat",
    type: BlockType.heat,
    name: "block.name.heat",
    iconUrl: "",
    iconType: IconType.BLOCK_HEAT,
    category: "chart",
    index: 10,
  },
  {
    id: "group",
    type: BlockType.group,
    name: "block.name.group",
    iconUrl: "",
    iconType: IconType.BLOCK_GROUP,
    category: "layout",
  },
  {
    id: "blockPanel",
    type: BlockType.blockPanel,
    name: "block.name.blockPanel",
    iconUrl: "",
    iconType: IconType.BLOCK_PANEL,
    category: "layout",
  },

  {
    id: "tabs",
    type: BlockType.tabs,
    name: "block.name.tabs",
    iconUrl: "",
    iconType: IconType.BLOCK_TABS,
    category: "layout",
  },
  {
    id: "scene",
    type: BlockType.scene,
    name: "block.name.scene",
    iconUrl: "",
    iconType: IconType.BLOCK_SCENE,
    category: "layout",
  },
  {
    id: "splitter",
    type: BlockType.splitter,
    name: "block.name.splitter",
    iconUrl: "",
    iconType: IconType.BLOCK_SPLITTER,
    category: "layout",
  },
  {
    id: "carousel",
    type: BlockType.carousel,
    name: "block.name.carousel",
    iconUrl: "",
    iconType: IconType.BLOCK_CAROUSEL,
    category: "layout",
  },
  {
    id: "think",
    type: BlockType.think,
    name: "block.name.think",
    iconUrl: "",
    iconType: IconType.BLOCK_THINK,
    category: "ai",
  },
  {
    id: "functionPanel",
    type: BlockType.functionPanel,
    name: "block.name.functionPanel",
    iconUrl: "",
    iconType: IconType.BLOCK_FUNCTION_PANEL,
    category: "window",
  },
  {
    id: "code",
    type: BlockType.code,
    name: "block.name.code",
    iconUrl: "",
    iconType: IconType.BLOCK_CODE,
    category: "window",
  },
  {
    id: "terminal",
    type: BlockType.terminal,
    name: "block.name.terminal",
    iconUrl: "",
    iconType: IconType.BLOCK_TERMINAL,
    category: "window",
  },
  {
    id: "dbSource",
    type: BlockType.dbSource,
    name: "block.name.dbSource",
    iconUrl: "",
    iconType: IconType.BLOCK_DB_SOURCE,
    category: "data",
  },
  // spider（数据获取）半成品，能力由 etlDag 的 http 节点覆盖；不在卡片面板展示，保留类型以兼容已有看板
  {
    id: "etlDag",
    type: BlockType.etlDag,
    name: "block.name.etlDag",
    iconUrl: "",
    iconType: IconType.BLOCK_ETL_DAG,
    category: "data",
  },
  // 输入/输出卡片仅在流程内部使用，不在卡片面板展示
  {
    id: "filter",
    type: BlockType.filter,
    name: "block.name.filter",
    iconUrl: "",
    iconType: IconType.BLOCK_FILTER,
    category: "filter",
  },
  {
    id: "timeFilter",
    type: BlockType.timeFilter,
    name: "block.name.timeFilter",
    iconUrl: "",
    iconType: IconType.BLOCK_TIME_FILTER,
    category: "filter",
  },
  {
    id: "variable",
    type: BlockType.variable,
    name: "block.name.variable",
    iconUrl: "",
    iconType: IconType.BLOCK_VARIABLE,
    category: "filter",
  },
  {
    id: "form",
    type: BlockType.form,
    name: "block.name.form",
    iconUrl: "",
    iconType: IconType.BLOCK_FORM,
    category: "form",
  },
  {
    id: "input",
    type: BlockType.input,
    name: "block.name.input",
    iconUrl: "",
    iconType: IconType.BLOCK_INPUT,
    category: "form",
  },
  {
    id: "button",
    type: BlockType.button,
    name: "block.name.button",
    iconUrl: "",
    iconType: IconType.BLOCK_BUTTON,
    category: "form",
  },
  {
    id: "datePicker",
    type: BlockType.datePicker,
    name: "block.name.datePicker",
    iconUrl: "",
    iconType: IconType.BLOCK_DATE_PICKER,
    category: "form",
  },
  {
    id: "switch",
    type: BlockType.switch,
    name: "block.name.switch",
    iconUrl: "",
    iconType: IconType.BLOCK_SWITCH,
    category: "form",
  },
  {
    id: "radio",
    type: BlockType.radio,
    name: "block.name.radio",
    iconUrl: "",
    iconType: IconType.BLOCK_RADIO,
    category: "form",
  },
  {
    id: "checkbox",
    type: BlockType.checkbox,
    name: "block.name.checkbox",
    iconUrl: "",
    iconType: IconType.BLOCK_CHECKBOX,
    category: "form",
  },
  {
    id: "slider",
    type: BlockType.slider,
    name: "block.name.slider",
    iconUrl: "",
    iconType: IconType.BLOCK_SLIDER,
    category: "form",
  },
  {
    id: "select",
    type: BlockType.select,
    name: "block.name.select",
    iconUrl: "",
    iconType: IconType.BLOCK_SELECT,
    category: "form",
  },
  {
    id: "mulitSelect",
    type: BlockType.mulitSelect,
    name: "block.name.mulitSelect",
    iconUrl: "",
    iconType: IconType.BLOCK_MULIT_SELECT,
    category: "form",
  },
  {
    id: "autoComplete",
    type: BlockType.autoComplete,
    name: "block.name.autoComplete",
    iconUrl: "",
    iconType: IconType.BLOCK_AUTO_COMPLETE,
    category: "form",
  },
  {
    id: "cascader",
    type: BlockType.cascader,
    name: "block.name.cascader",
    iconUrl: "",
    iconType: IconType.BLOCK_CASCADER,
    category: "form",
  },
  {
    id: "rate",
    type: BlockType.rate,
    name: "block.name.rate",
    iconUrl: "",
    iconType: IconType.BLOCK_RATE,
    category: "form",
  },
  {
    id: "colorPicker",
    type: BlockType.colorPicker,
    name: "block.name.colorPicker",
    iconUrl: "",
    iconType: IconType.BLOCK_COLOR_PICKER,
    category: "form",
  },
  {
    id: "modal",
    type: BlockType.modal,
    name: "block.name.modal",
    iconUrl: "",
    iconType: IconType.BLOCK_MODAL,
    category: "modal",
  },
  {
    id: "drawer",
    type: BlockType.drawer,
    name: "block.name.drawer",
    iconUrl: "",
    iconType: IconType.BLOCK_DRAWER,
    category: "modal",
  },
  {
    id: "message",
    type: BlockType.message,
    name: "block.name.message",
    iconUrl: "",
    iconType: IconType.BLOCK_MESSAGE,
    category: "modal",
  },
  {
    id: "notification",
    type: BlockType.notification,
    name: "block.name.notification",
    iconUrl: "",
    iconType: IconType.BLOCK_NOTIFICATION,
    category: "modal",
  },
  {
    id: "markdown",
    type: BlockType.markdown,
    name: "block.name.markdown",
    iconUrl: "",
    iconType: IconType.BLOCK_MARKDOWN,
    category: "office",
  },
  {
    id: "richText",
    type: BlockType.rickText,
    name: "block.name.richText",
    iconUrl: "",
    iconType: IconType.BLOCK_RICH_TEXT,
    category: "office",
  },
  {
    id: "text",
    type: BlockType.text,
    name: "block.name.text",
    iconUrl: "",
    iconType: IconType.BLOCK_TEXT,
    category: "office",
  },
  {
    id: "pic",
    type: BlockType.pic,
    name: "block.name.pic",
    iconUrl: "",
    iconType: IconType.BLOCK_IMAGE,
    category: "other",
  },
  {
    id: "video",
    type: BlockType.video,
    name: "block.name.video",
    iconUrl: "",
    iconType: IconType.BLOCK_VIDEO,
    category: "other",
  },
  {
    id: "iframe",
    type: BlockType.iframe,
    name: "block.name.iframe",
    iconUrl: "",
    iconType: IconType.BLOCK_IFRAME,
    category: "other",
  },
  {
    id: "excel",
    type: BlockType.excel,
    name: "block.name.excel",
    iconUrl: "",
    iconType: IconType.BLOCK_EXCEL,
    category: "office",
  },
  {
    id: "word",
    type: BlockType.word,
    name: "block.name.word",
    iconUrl: "",
    iconType: IconType.BLOCK_WORD,
    category: "office",
  },
  {
    id: "ppt",
    type: BlockType.ppt,
    name: "block.name.ppt",
    iconUrl: "",
    iconType: IconType.BLOCK_PPT,
    category: "office",
  },
  {
    id: "pdf",
    type: BlockType.pdf,
    name: "block.name.pdf",
    iconUrl: "",
    iconType: IconType.BLOCK_PDF,
    category: "office",
  },
  {
    id: "qrcode",
    type: BlockType.qrcode,
    name: "block.name.qrcode",
    iconUrl: "",
    iconType: IconType.BLOCK_QRCODE,
    category: "other",
  },
  {
    id: "clock",
    type: BlockType.clock,
    name: "block.name.clock",
    iconUrl: "",
    iconType: IconType.BLOCK_CLOCK,
    category: "other",
  },
  {
    id: "screenTask",
    type: BlockType.screenTask,
    name: "block.name.screenTask",
    iconUrl: "",
    iconType: IconType.BLOCK_SCREEN_TASK,
    category: "other",
  },
];

const PLUGIN_BLOCK_TYPES: Block.BlockTypeItem[] = [
  {
    id: "mainPanel",
    type: BlockType.mainPanel,
    name: "block.name.mainPanel",
    iconUrl: "",
    iconType: IconType.BLOCK_VSCODE_MAIN_PANEL,
    category: "plugin",
  },
  {
    id: "secondaryPanel",
    type: BlockType.secondaryPanel,
    name: "block.name.secondaryPanel",
    iconUrl: "",
    iconType: IconType.BLOCK_VSCODE_SECONDARY_PANEL,
    category: "plugin",
  },
  {
    id: "primarySidebar",
    type: BlockType.primarySidebar,
    name: "block.name.primarySidebar",
    iconUrl: "",
    iconType: IconType.BLOCK_VSCODE_SIDEBAR,
    category: "plugin",
  },
  {
    id: "statusBar",
    type: BlockType.statusBar,
    name: "block.name.statusBar",
    iconUrl: "",
    iconType: IconType.BLOCK_VSCODE_STATUS_BAR,
    category: "plugin",
  },
  {
    id: "menuBar",
    type: BlockType.menuBar,
    name: "block.name.menuBar",
    iconUrl: "",
    iconType: IconType.BLOCK_VSCODE_MENU_BAR,
    category: "plugin",
  },
];

const getUsedBoardIds = (
  splitPanels: WorkFrame.SplitPanel[],
  activePanelId: string,
) => {
  let usedBoardIds: string[] = [];
  const activePanel = splitPanels.find((panel) => panel.id === activePanelId);
  const activedTabBoardIds = splitPanels
    .map((panel) => {
      const activeTab = panel.tabs.find((tab) => tab.id === panel.activeTabId);
      return activeTab?.boardId;
    })
    .filter((id) => id);
  if (activePanel) {
    const activeTab = activePanel.tabs.find(
      (tab) => tab.id === activePanel.activeTabId,
    );
    if (activeTab) {
      usedBoardIds.push(activeTab.boardId);
    }
  }
  usedBoardIds = uniq(usedBoardIds.concat(activedTabBoardIds));
  splitPanels.forEach((panel) => {
    const boardIds = panel.tabs.map((tab) => tab.boardId).filter((id) => id);
    usedBoardIds = usedBoardIds.concat(boardIds);
  });
  usedBoardIds = uniq(usedBoardIds);
  return usedBoardIds;
};

const chunkBoards = (boards: Blocksboard.Details[], usedBoardIds: string[]) => {
  const boardIds = boards.map((b) => b.id);
  const newUsedBoardIds = chunk(usedBoardIds, 50)[0];
  const newBoardIds = chunk(uniq(newUsedBoardIds.concat(boardIds)), 50)[0];
  const newBoards = boards.filter((b) => {
    return newBoardIds.includes(b.id);
  });
  return newBoards;
};

// 获取board编辑参数
const getEditParams = (board: Blocksboard.Details) => {
  const params = pick(board, BOARD_EDIT_KEYS);
  return { ...params, type: params.type || "dashboard" };
};

// 稳定序列化，避免键顺序不同被当成内容变化
const normalizeJson = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeJson(item));
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const normalized: Record<string, unknown> = {};
    Object.keys(record)
      .sort()
      .forEach((key) => {
        const next = record[key];
        if (next !== undefined) {
          normalized[key] = normalizeJson(next);
        }
      });
    return normalized;
  }
  return value;
};

// 文件可保存内容的指纹，用于判断页签是否有未保存修改
const getBoardContentKey = (board: {
  id?: string;
  name?: string;
  type?: string;
  blocks?: Block.Item[];
}) => {
  return JSON.stringify(
    normalizeJson({
      id: board.id || "",
      name: board.name || "",
      type: board.type || "dashboard",
      blocks: board.blocks || [],
    }),
  );
};

// 按 index 升序排列；未设置 index 的项排在后面并保持相对顺序（稳定排序）
const sortBlockTypesByIndex = (items: Block.BlockTypeItem[]) => {
  return items
    .map((item, order) => ({ item, order }))
    .sort((a, b) => {
      const ai = a.item.index ?? Number.MAX_SAFE_INTEGER;
      const bi = b.item.index ?? Number.MAX_SAFE_INTEGER;
      if (ai !== bi) {
        return ai - bi;
      }
      return a.order - b.order;
    })
    .map(({ item }) => item);
};

// 获取卡片类型数组
const getBlockTypes = (options?: { includePlugin?: boolean }) => {
  const dynamicPluginBlocks = getAllBlockTypes().map((def) => ({
    id: def.type,
    type: def.type as any, // Cast to BlockType
    name: def.title,
    iconUrl: def.iconUrl,
    iconType: def.icon as any,
    category: def.category || "plugin",
    index: def.index,
  }));

  const items = options?.includePlugin
    ? SYS_BLOCK_TYPES.concat(PLUGIN_BLOCK_TYPES, dynamicPluginBlocks)
    : SYS_BLOCK_TYPES.concat(dynamicPluginBlocks);
  return sortBlockTypesByIndex(items);
};

// 获取卡片类型展示名：插件注册类型直接用已本地化的 title，内置类型按 i18n key 翻译
const getBlockTypeName = (
  type: string | undefined,
  i18nText: (key: string, values?: Record<string, string | number>) => string,
) => {
  if (!type) {
    return "";
  }
  // 插件注册的类型：title 已是本地化文本，直接使用
  const pluginBlock = getBlockType(type);
  if (pluginBlock) {
    return pluginBlock.title;
  }
  // 内置类型：按 i18n key 翻译，翻译缺失时回退类型id
  const key = `block.name.${type}`;
  const translated = i18nText(key);
  if (!translated || translated === key) {
    return type;
  }
  return translated;
};

// 新增卡片id
const newCardId = () => {
  return ADD_CARD_ID;
};

// 获取组件最小宽度
const getBlockMinW = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.minW !== undefined) {
      return pluginBlock.defaultSize.minW;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.minW || 1;
  }
  return 1;
};

// 获取组件最小高度
const getBlockMinH = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.minH !== undefined) {
      return pluginBlock.defaultSize.minH;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.minH || 2;
  }
  return 2;
};

// 获取组件默认宽度
const getBlockW = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.w !== undefined) {
      return pluginBlock.defaultSize.w;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.w || 1;
  }
  return 1;
};

// 获取组件默认高度
const getBlockH = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.h !== undefined) {
      return pluginBlock.defaultSize.h;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.h || 2;
  }
  return 2;
};

// 获取组件最大高度
const getBlockMaxH = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.maxH !== undefined) {
      return pluginBlock.defaultSize.maxH;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.maxH || undefined;
  }
  return undefined;
};

// 获取组件最大宽度
const getBlockMaxW = (blockType?: BlockType | string) => {
  if (blockType) {
    const pluginBlock = getBlockType(blockType as string);
    if (pluginBlock?.defaultSize?.maxW !== undefined) {
      return pluginBlock.defaultSize.maxW;
    }
    return DEFAULT_BLOCK_SIZE[blockType]?.maxW || 24;
  }
  return 24;
};

// 是否时可设置大小的组件
const isResizableBlock = (cardType?: BlockType | string) => {
  if (
    cardType &&
    [BlockType.statusBar].map((item) => item.toString()).includes(cardType)
  ) {
    return false;
  }
  return true;
};

const getGroupGridMinH = (item: Block.Item) => {
  if (item.options?.group?.expand) {
    return getBlockH(BlockType.group);
  }
  return getBlockMinH(BlockType.group);
};

type OccupiedRect = { x: number; y: number; w: number; h: number };

const rectsOverlap = (a: OccupiedRect, b: OccupiedRect) => {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
};

// 在当前仪表盘栅格里找第一块能放下的空位，放不下则接到现有内容下方 - AgentCode
const findOpenLayout = (
  blocks: Array<{ layout?: { x?: number; y?: number; w?: number; h?: number } }>,
  w: number,
  h: number,
  cols = 24,
): { x: number; y: number } => {
  const columns = Math.max(1, cols);
  const width = Math.min(Math.max(1, Math.round(w) || 1), columns);
  const height = Math.max(1, Math.round(h) || 1);
  const occupied: OccupiedRect[] = [];
  blocks.forEach((item) => {
    const layout = item.layout;
    if (!layout) {
      return;
    }
    occupied.push({
      x: Math.max(0, layout.x ?? 0),
      y: Math.max(0, layout.y ?? 0),
      w: Math.max(1, layout.w ?? 1),
      h: Math.max(1, layout.h ?? 1),
    });
  });
  const bottom = occupied.reduce((max, rect) => Math.max(max, rect.y + rect.h), 0);
  for (let y = 0; y <= bottom; y++) {
    for (let x = 0; x <= columns - width; x++) {
      const next = { x, y, w: width, h: height };
      if (!occupied.some((rect) => rectsOverlap(next, rect))) {
        return { x, y };
      }
    }
  }
  return { x: 0, y: bottom };
};

export default {
  getUsedBoardIds,
  chunkBoards,
  getEditParams,
  getBoardContentKey,
  getBlockTypes,
  getBlockTypeName,
  newCardId,
  getBlockMaxH,
  getBlockMaxW,
  getBlockMinH,
  getBlockMinW,
  getBlockW,
  getBlockH,
  getGroupGridMinH,
  isResizableBlock,
  findOpenLayout,
};

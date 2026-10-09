/**
 * 新建卡片的外框与浮层默认样式
 */
import { cloneDeep, isEmpty, isEqual, isNil, omitBy, pick } from "lodash";
import { BlockType } from "enums";

export type PanelStyleKey =
  | "bgColor"
  | "titleAlign"
  | "titleColor"
  | "titleBold"
  | "titleItalic"
  | "showShadow"
  | "shadow"
  | "padding"
  | "border"
  | "radius";

export type PanelStyle = Pick<Block.CommonOptions, PanelStyleKey>;

export interface ComponentStyle {
  panel?: PanelStyle;
  tooltip?: Partial<Block.ChartTooltip>;
}

const PANEL_STYLE_KEYS: PanelStyleKey[] = [
  "bgColor",
  "titleAlign",
  "titleColor",
  "titleBold",
  "titleItalic",
  "showShadow",
  "shadow",
  "padding",
  "border",
  "radius",
];

const TOOLTIP_STYLE_KEYS: (keyof Block.ChartTooltip)[] = [
  "show",
  "type",
  "bgColor",
  "color",
  "fontFamily",
  "bold",
  "italic",
  "activeColor",
  "activeFontFamily",
  "activeBold",
  "activeItalic",
  "showShadow",
  "boxShadow",
  "padding",
  "border",
  "radius",
];

// 编辑器打开时会自动补上的边框，内置默认值里带上，避免设置页一打开就显示为已修改
const DEFAULT_BORDER: Block.FrameBorder[] = [
  { id: "default", position: "all", color: "#ccccdc12", width: 1 },
];

// 卡片外框的内置默认值
const PANEL_STYLE_BUILTIN: PanelStyle = {
  bgColor: "#ffffff",
  titleAlign: "center",
  titleColor: "#172634",
  titleBold: false,
  titleItalic: false,
  showShadow: false,
  shadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.2)",
  padding: { all: 8 },
};

// 浮层的内置默认值，与折线图新建时的浮层一致
const TOOLTIP_STYLE_BUILTIN: Block.ChartTooltip = {
  show: true,
  type: "all",
  bgColor: "#ffffff",
  color: "#6f7782",
  activeColor: "#172634",
  showShadow: true,
  radius: { all: 8 },
  padding: { all: 8 },
};

// 带浮层配置的内置卡片类型
const TOOLTIP_BLOCK_TYPES: string[] = [
  BlockType.line,
  BlockType.pie,
  BlockType.radar,
  BlockType.heat,
  BlockType.candlestick,
];

let savedStyle: ComponentStyle = {};

// 清空的配置项不保存，与后端整理后的结果保持一致
const pickPanelStyle = (value?: Partial<Block.CommonOptions>): PanelStyle =>
  omitBy(pick(value || {}, PANEL_STYLE_KEYS), isNil);

const pickTooltipStyle = (
  value?: Partial<Block.ChartTooltip>,
): Partial<Block.ChartTooltip> =>
  omitBy(pick(value || {}, TOOLTIP_STYLE_KEYS), isNil);

// 设置页的初始草稿：已保存的分组用保存值，否则用内置默认值
const getEditableStyle = (
  style: ComponentStyle,
): Required<ComponentStyle> => ({
  panel: {
    border: DEFAULT_BORDER,
    ...(style.panel || PANEL_STYLE_BUILTIN),
  },
  tooltip: {
    border: DEFAULT_BORDER,
    ...(style.tooltip || TOOLTIP_STYLE_BUILTIN),
  },
});

// 与内置默认值相同的分组不保存，保持原有的新建行为
const toSavedStyle = (draft: Required<ComponentStyle>): ComponentStyle => {
  const builtin = getEditableStyle({});
  const result: ComponentStyle = {};
  const panel = pickPanelStyle(draft.panel);
  const tooltip = pickTooltipStyle(draft.tooltip);
  if (!isEqual(panel, builtin.panel)) {
    result.panel = panel;
  }
  if (!isEqual(tooltip, builtin.tooltip)) {
    result.tooltip = tooltip;
  }
  return result;
};

const setSavedStyle = (style?: ComponentStyle) => {
  savedStyle = {
    panel: isEmpty(style?.panel) ? undefined : pickPanelStyle(style?.panel),
    tooltip: isEmpty(style?.tooltip)
      ? undefined
      : pickTooltipStyle(style?.tooltip),
  };
};

/**
 * 把保存的默认样式套到新卡片上。
 * 外框：只替换仍是内置默认值的字段，文本、表单等类型自带的特殊外框（如透明背景）保持不变。
 * 浮层：作用于带浮层的卡片，覆盖类型自带的浮层默认值。
 */
const applyToNewBlock = (
  type: string,
  commonOptions: Block.CommonOptions,
  builtinPanel: Block.CommonOptions,
): Block.CommonOptions => {
  const { panel, tooltip } = savedStyle;
  if (!panel && !tooltip) {
    return commonOptions;
  }
  const next: Block.CommonOptions = { ...commonOptions };
  if (panel) {
    PANEL_STYLE_KEYS.forEach((key) => {
      if (panel[key] === undefined) {
        return;
      }
      if (!isEqual(commonOptions[key], builtinPanel[key])) {
        return;
      }
      Object.assign(next, { [key]: cloneDeep(panel[key]) });
    });
  }
  if (tooltip && (TOOLTIP_BLOCK_TYPES.includes(type) || commonOptions.tooltip)) {
    next.tooltip = {
      ...TOOLTIP_STYLE_BUILTIN,
      ...commonOptions.tooltip,
      ...cloneDeep(tooltip),
    };
  }
  return next;
};

export default {
  PANEL_STYLE_BUILTIN,
  getEditableStyle,
  toSavedStyle,
  setSavedStyle,
  applyToNewBlock,
};

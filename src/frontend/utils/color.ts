import { isNumber } from "lodash";
// 基于 Ant Design 色彩体系的核心分类色，按相邻辨识度排序 - AgentCode
const NORMAL_COLORS = [
  "#1677FF",
  "#52C41A",
  "#FA541C",
  "#722ED1",
  "#FAAD14",
  "#13C2C2",
  "#EB2F96",
  "#A0D911",
  "#F5222D",
  "#FA8C16",
];

// 中性色采用 Ant Design 中性色阶，保证文字对比度稳定 - AgentCode
const BLACK_COLORS = [
  "#262626",
  "#141414",
  "#595959",
  "#8C8C8C",
  "#BFBFBF",
  "#D9D9D9",
  "#F5F5F5",
  "#FFFFFF",
];
// 浅色背景采用同体系的最浅色阶 - AgentCode
const LIGHT_COLORS = [
  "#FFF1F0",
  "#FFF2E8",
  "#FFF7E6",
  "#FFFBE6",
  "#FCFFE6",
  "#F6FFED",
  "#E6FFFB",
  "#E6F4FF",
  "#F9F0FF",
  "#FFF0F6",
];

// 可选色按“标准、柔和、深色”三层排列，每层保持相同色相顺序 - AgentCode
const NORMAL_PICKER_COLORS = [
  ...NORMAL_COLORS,
  "#91CAFF",
  "#95DE64",
  "#FF9C6E",
  "#B37FEB",
  "#FFD666",
  "#5CDBD3",
  "#FF85C0",
  "#D3F261",
  "#FF7875",
  "#FFC069",
  "#0958D9",
  "#389E0D",
  "#D4380D",
  "#531DAB",
  "#D48806",
  "#08979C",
  "#C41D7F",
  "#7CB305",
  "#CF1322",
  "#D46B08",
];

// FatNotes 渐变色阶统一采用 Ant Design 色阶，避免维护重复的数量映射 - AgentCode
const GRADIENT_RAMPS: Record<string, readonly string[]> = {
  blue: [
    "#E6F4FF",
    "#91CAFF",
    "#69B1FF",
    "#4096FF",
    "#1677FF",
    "#0958D9",
    "#003EB3",
    "#002C8C",
    "#001D66",
  ],
  red: [
    "#FFF1F0",
    "#FFA39E",
    "#FF7875",
    "#FF4D4F",
    "#F5222D",
    "#CF1322",
    "#A8071A",
    "#820014",
    "#5C0011",
  ],
  orange: [
    "#FFF7E6",
    "#FFD591",
    "#FFC069",
    "#FFA940",
    "#FA8C16",
    "#D46B08",
    "#AD4E00",
    "#873800",
    "#612500",
  ],
  green: [
    "#F6FFED",
    "#B7EB8F",
    "#95DE64",
    "#73D13D",
    "#52C41A",
    "#389E0D",
    "#237804",
    "#135200",
    "#092B00",
  ],
  violet: [
    "#F0F5FF",
    "#ADC6FF",
    "#85A5FF",
    "#597EF7",
    "#2F54EB",
    "#1D39C4",
    "#10239E",
    "#061178",
    "#030852",
  ],
  purple: [
    "#F9F0FF",
    "#D3ADF7",
    "#B37FEB",
    "#9254DE",
    "#722ED1",
    "#531DAB",
    "#391085",
    "#22075E",
    "#120338",
  ],
  ocher: [
    "#FFFBE6",
    "#FFE58F",
    "#FFD666",
    "#FFC53D",
    "#FAAD14",
    "#D48806",
    "#AD6800",
    "#874D00",
    "#613400",
  ],
  gray: [
    "#FAFAFA",
    "#F0F0F0",
    "#D9D9D9",
    "#BFBFBF",
    "#8C8C8C",
    "#595959",
    "#434343",
    "#262626",
    "#141414",
  ],
  heat: [
    "#10239E",
    "#2F54EB",
    "#69B1FF",
    "#BAE0FF",
    "#E6F4FF",
    "#FFFBE6",
    "#FFD666",
    "#FA8C16",
    "#FA541C",
    "#F5222D",
    "#820014",
  ],
};

type ColorType = "text" | "textBg" | "chart" | string;

// 外框与浮层推荐色上限，与设置存储保持一致
const MAX_RECOMMEND_COLORS = 64;

const HEX_COLOR = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

// 规范为 #RRGGBB 或 #RRGGBBAA；非法颜色返回空
const normalizeRecommendColor = (value?: string): string | null => {
  if (!value) {
    return null;
  }
  const raw = value.trim();
  if (!HEX_COLOR.test(raw)) {
    return null;
  }
  const hex =
    raw.length === 4
      ? "#" +
        raw
          .slice(1)
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : raw;
  return hex.toUpperCase();
};

// 获取颜色列表
const getColors = (type?: ColorType): string[] => {
  switch (type) {
    case "text":
      return [...BLACK_COLORS, ...NORMAL_COLORS];
    case "textBg":
      return ["#FFFFFF00", ...LIGHT_COLORS, ...NORMAL_COLORS];
    case "chart":
      return NORMAL_PICKER_COLORS;
    default:
      return NORMAL_COLORS;
  }
};

const RECOMMEND_COLOR_SLOTS = [
  "panel.bg",
  "panel.title",
  "panel.border",
  "tooltip.bg",
  "tooltip.activeFont",
  "tooltip.font",
  "tooltip.border",
] as const;

type RecommendColorSlot = (typeof RECOMMEND_COLOR_SLOTS)[number];

const RECOMMEND_COLOR_SLOT_TYPES: Record<
  RecommendColorSlot,
  "text" | "textBg" | "chart"
> = {
  "panel.bg": "textBg",
  "panel.title": "text",
  "panel.border": "textBg",
  "tooltip.bg": "chart",
  "tooltip.activeFont": "chart",
  "tooltip.font": "chart",
  "tooltip.border": "textBg",
};

// 某一颜色项的内置默认色
const getSlotDefaultColors = (slot: string): string[] => {
  const type = RECOMMEND_COLOR_SLOT_TYPES[slot as RecommendColorSlot];
  if (!type) {
    return [];
  }
  const result: string[] = [];
  getColors(type).forEach((item) => {
    const normalized = normalizeRecommendColor(item);
    if (!normalized || result.includes(normalized)) {
      return;
    }
    result.push(normalized);
  });
  return result;
};

// 缺省项用内置默认色补齐，已保存的项（含空列表）保持原样
const mergeRecommendColors = (
  saved?: Record<string, string[]>,
): Record<string, string[]> => {
  const source = saved || {};
  const draft: Record<string, string[]> = {};
  RECOMMEND_COLOR_SLOTS.forEach((slot) => {
    const stored = source[slot];
    draft[slot] = Array.isArray(stored) ? [...stored] : getSlotDefaultColors(slot);
  });
  return draft;
};

// js 判断颜色是否为深色 true为深色 设置字体颜色为白色
const isDarkColor = (bgColor?: string) => {
  if (!bgColor) {
    return;
  }
  let rgb = [];
  if (bgColor?.indexOf("#") != -1) {
    const color = bgColor.slice(1); // 去掉'#'号
    rgb = [
      parseInt(`0x${color.slice(0, 2)}`),
      parseInt(`0x${color.slice(2, 4)}`),
      parseInt(`0x${color.slice(4, 6)}`),
    ];
  } else {
    rgb = bgColor?.split(",")?.map((item) => Number(item));
  }
  let level = false;
  if (rgb?.length >= 2) {
    level = 0.213 * rgb[0] + 0.715 * rgb[1] + 0.072 * rgb[2] <= 180;
  }
  return level;
};

// js判断一个颜色是透明的
const isTransparent = (color?: string) => {
  if (!color) {
    return false;
  }
  // 将颜色转换为RGBA字符串
  const rgba = color.toString();

  // 检查字符串是否以rgba(,)开始，并提取alpha值
  const matches = rgba.match(/rgba\(,,\s*,\s*(\d+(?:\.\d+)?)\)/i);
  if (matches && matches.length > 1) {
    // 提取并返回alpha值
    const alpha = parseFloat(matches[1]);
    if (alpha === 0) {
      return true;
    }
  }

  if (color.startsWith("#") && color.length === 9 && color.endsWith("00")) {
    return true;
  }
  // 如果不是RGBA格式或没有匹配到，默认不是透明色
  return false;
};

interface CList {
  [x: string]: Array<string>;
}

// 图形颜色选择方案对应的具体颜色值
const CHART_COLORS: CList = {
  classic: NORMAL_COLORS,
  cold: ["#13C2C2", "#1677FF", "#2F54EB", "#722ED1", "#531DAB"],
  hot: ["#FAAD14", "#FA8C16", "#FA541C", "#F5222D", "#CF1322"],
};

const getColorsByTheme = (value: string): string[] => {
  return CHART_COLORS[value] || NORMAL_COLORS;
};

// 后去新的展示值颜色
const getNewDisplayValueColor = (
  displayValues: Block.DisplayValue[],
  colorType?: ColorType,
) => {
  const existesColors = displayValues.map((dV) => {
    if (colorType === "text") {
      return dV.fontColor;
    } else {
      return dV.color;
    }
  });
  const selectableColors = getColors(colorType);
  const newColor = selectableColors.find(
    (item) => !existesColors.includes(item),
  );
  if (newColor) {
    return newColor;
  }
  // 在selecteableColors中随机取一个颜色
  const randomIndex = Math.floor(Math.random() * selectableColors.length);
  return selectableColors[randomIndex];
};

// 从完整色阶中等距抽取指定数量的颜色 - AgentCode
const sampleGradientRamp = (
  colors: readonly string[],
  sampleCount: number,
): string[] => {
  if (colors.length <= sampleCount) {
    return [...colors];
  }
  return Array.from({ length: sampleCount }, (_, index) => {
    const position = Math.round(
      (index * (colors.length - 1)) / (sampleCount - 1),
    );
    return colors[position];
  });
};

// 获取自动渐变颜色 - AgentCode
const getGradientAutoColorList = (gradientTheme: string, reverse?: boolean) => {
  const colorList = sampleGradientRamp(GRADIENT_RAMPS[gradientTheme] || [], 5);
  if (reverse) {
    return colorList.reverse();
  }
  return colorList;
};

// 获取可用渐变主题 - AgentCode
const getGradientTypes = () => {
  return Object.keys(GRADIENT_RAMPS);
};

// 获取渐变颜色 - AgentCode
const getGradientColors = (gradientType: string, reverse?: boolean) => {
  const colors = [...(GRADIENT_RAMPS[gradientType] || [])];
  if (reverse) {
    return colors.reverse();
  }
  return colors;
};

// 获取渐变颜色值
const getGradientColor = (
  gradientType: string,
  reverse: boolean,
  value: number,
  min: number,
  max: number,
) => {
  const baseColors = getGradientColors(gradientType);
  const colors = reverse ? [...baseColors].reverse() : baseColors;
  return getGradientColorByValue(colors, value, min, max);
};

// 获取渐变颜色
const getGradientColorByValue = (
  colors: string[],
  value: number,
  min: number,
  max: number,
) => {
  const n = colors.length;
  if (n === 0) {
    return "";
  }
  if (max === min) {
    return colors[0];
  }
  const t = (value - min) / (max - min);
  const nt = Math.max(0, Math.min(1, t));
  const idx = Math.min(n - 1, Math.floor(nt * n));
  return colors[idx];
};

// 获取范围渐变颜色
const getRangeGradientColors = (
  gradientType: string,
  reverse: boolean,
  min: number,
  max: number,
  range: [number, number],
) => {
  const baseColors = getGradientColors(gradientType);
  const colors = reverse ? [...baseColors].reverse() : baseColors;
  return getRangeGradientColors2(colors, min, max, range);
};

const getRangeGradientColors2 = (
  colors: string[],
  min: number,
  max: number,
  range: [number, number],
) => {
  const [rMin, rMax] = range;
  const rMinColor = getGradientColorByValue(colors, rMin, min, max);
  const rMaxColor = getGradientColorByValue(colors, rMax, min, max);
  const rangeMinIndex = colors.findIndex((c) => c === rMinColor);
  const rangeMaxIndex = colors.findIndex((c) => c === rMaxColor);
  return colors.filter((_, index) => {
    return rangeMinIndex <= index && index <= rangeMaxIndex;
  });
};

// 通过index获取颜色
const getColorByIndex = (colors: string[], index?: number) => {
  const n = colors.length;
  if (n === 0 || !isNumber(index)) {
    return "";
  }
  const idx = ((index % n) + n) % n;
  return colors[idx];
};

// 创建div渐变背景 以一个颜色为主色生成渐变 type为weak时主色最强，往后颜色逐渐变弱 为strong时主色最弱，往后颜色逐渐变强  direction表示渐变方向
const createGradientBg = (
  colorValue: string,
  type: "weak" | "strong" = "weak",
  direction:
    | "topToBottom"
    | "bottomToTop"
    | "leftToRight"
    | "rightToLeft" = "topToBottom",
) => {
  if (!colorValue) {
    return "";
  }
  const color = colorToHex(colorValue);
  let rgb: number[] = [];
  if (color.indexOf("#") !== -1) {
    const hex = color.slice(1); // 去掉'#'号
    if (hex.length === 3) {
      rgb = [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    } else {
      rgb = [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ];
    }
  } else if (color.startsWith("rgb")) {
    const match = color.match(/\d+/g);
    if (match && match.length >= 3) {
      rgb = [parseInt(match[0]), parseInt(match[1]), parseInt(match[2])];
    }
  } else {
    return color;
  }

  const [r, g, b] = rgb;
  // 强的一端透明度为0.2
  const strongColor = `rgba(${r}, ${g}, ${b}, 0.2)`;
  // 弱的一端透明度为0
  const weakColor = `rgba(${r}, ${g}, ${b}, 0)`;

  let startColor = strongColor;
  let endColor = weakColor;

  // strong模式：从弱到强
  if (type === "strong") {
    startColor = weakColor;
    endColor = strongColor;
  }

  const directionMap: Record<string, string> = {
    topToBottom: "to bottom",
    bottomToTop: "to top",
    leftToRight: "to right",
    rightToLeft: "to left",
  };

  return `linear-gradient(${directionMap[direction]}, ${startColor}, ${endColor})`;
};

// 将颜色转化为16进制 颜色可以为名称如 red  ,或16进制 如#234444 或rgb 或rgba
const colorToHex = (color: string) => {
  if (!color) return "";
  const c = color.trim().toLowerCase();

  if (c.startsWith("#")) {
    if (c.length === 4) {
      return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
    }
    return c;
  }

  if (c.startsWith("rgb")) {
    const parts = c.match(/(\d+)/g);
    if (!parts || parts.length < 3) return "";

    const r = parseInt(parts[0]).toString(16).padStart(2, "0");
    const g = parseInt(parts[1]).toString(16).padStart(2, "0");
    const b = parseInt(parts[2]).toString(16).padStart(2, "0");

    return `#${r}${g}${b}`;
  }

  const colorNames: Record<string, string> = {
    aliceblue: "#f0f8ff",
    antiquewhite: "#faebd7",
    aqua: "#00ffff",
    aquamarine: "#7fffd4",
    azure: "#f0ffff",
    beige: "#f5f5dc",
    bisque: "#ffe4c4",
    black: "#000000",
    blanchedalmond: "#ffebcd",
    blue: "#0000ff",
    blueviolet: "#8a2be2",
    brown: "#a52a2a",
    burlywood: "#deb887",
    cadetblue: "#5f9ea0",
    chartreuse: "#7fff00",
    chocolate: "#d2691e",
    coral: "#ff7f50",
    cornflowerblue: "#6495ed",
    cornsilk: "#fff8dc",
    crimson: "#dc143c",
    cyan: "#00ffff",
    darkblue: "#00008b",
    darkcyan: "#008b8b",
    darkgoldenrod: "#b8860b",
    darkgray: "#a9a9a9",
    darkgreen: "#006400",
    darkgrey: "#a9a9a9",
    darkkhaki: "#bdb76b",
    darkmagenta: "#8b008b",
    darkolivegreen: "#556b2f",
    darkorange: "#ff8c00",
    darkorchid: "#9932cc",
    darkred: "#8b0000",
    darksalmon: "#e9967a",
    darkseagreen: "#8fbc8f",
    darkslateblue: "#483d8b",
    darkslategray: "#2f4f4f",
    darkslategrey: "#2f4f4f",
    darkturquoise: "#00ced1",
    darkviolet: "#9400d3",
    deeppink: "#ff1493",
    deepskyblue: "#00bfff",
    dimgray: "#696969",
    dimgrey: "#696969",
    dodgerblue: "#1e90ff",
    firebrick: "#b22222",
    floralwhite: "#fffaf0",
    forestgreen: "#228b22",
    fuchsia: "#ff00ff",
    gainsboro: "#dcdcdc",
    ghostwhite: "#f8f8ff",
    gold: "#ffd700",
    goldenrod: "#daa520",
    gray: "#808080",
    green: "#008000",
    greenyellow: "#adff2f",
    grey: "#808080",
    honeydew: "#f0fff0",
    hotpink: "#ff69b4",
    indianred: "#cd5c5c",
    indigo: "#4b0082",
    ivory: "#fffff0",
    khaki: "#f0e68c",
    lavender: "#e6e6fa",
    lavenderblush: "#fff0f5",
    lawngreen: "#7cfc00",
    lemonchiffon: "#fffacd",
    lightblue: "#add8e6",
    lightcoral: "#f08080",
    lightcyan: "#e0ffff",
    lightgoldenrodyellow: "#fafad2",
    lightgray: "#d3d3d3",
    lightgreen: "#90ee90",
    lightgrey: "#d3d3d3",
    lightpink: "#ffb6c1",
    lightsalmon: "#ffa07a",
    lightseagreen: "#20b2aa",
    lightskyblue: "#87cefa",
    lightslategray: "#778899",
    lightslategrey: "#778899",
    lightsteelblue: "#b0c4de",
    lightyellow: "#ffffe0",
    lime: "#00ff00",
    limegreen: "#32cd32",
    linen: "#faf0e6",
    magenta: "#ff00ff",
    maroon: "#800000",
    mediumaquamarine: "#66cdaa",
    mediumblue: "#0000cd",
    mediumorchid: "#ba55d3",
    mediumpurple: "#9370db",
    mediumseagreen: "#3cb371",
    mediumslateblue: "#7b68ee",
    mediumspringgreen: "#00fa9a",
    mediumturquoise: "#48d1cc",
    mediumvioletred: "#c71585",
    midnightblue: "#191970",
    mintcream: "#f5fffa",
    mistyrose: "#ffe4e1",
    moccasin: "#ffe4b5",
    navajowhite: "#ffdead",
    navy: "#000080",
    oldlace: "#fdf5e6",
    olive: "#808000",
    olivedrab: "#6b8e23",
    orange: "#ffa500",
    orangered: "#ff4500",
    orchid: "#da70d6",
    palegoldenrod: "#eee8aa",
    palegreen: "#98fb98",
    paleturquoise: "#afeeee",
    palevioletred: "#db7093",
    papayawhip: "#ffefd5",
    peachpuff: "#ffdab9",
    peru: "#cd853f",
    pink: "#ffc0cb",
    plum: "#dda0dd",
    powderblue: "#b0e0e6",
    purple: "#800080",
    rebeccapurple: "#663399",
    red: "#ff0000",
    rosybrown: "#bc8f8f",
    royalblue: "#4169e1",
    saddlebrown: "#8b4513",
    salmon: "#fa8072",
    sandybrown: "#f4a460",
    seagreen: "#2e8b57",
    seashell: "#fff5ee",
    sienna: "#a0522d",
    silver: "#c0c0c0",
    skyblue: "#87ceeb",
    slateblue: "#6a5acd",
    slategray: "#708090",
    slategrey: "#708090",
    snow: "#fffafa",
    springgreen: "#00ff7f",
    steelblue: "#4682b4",
    tan: "#d2b48c",
    teal: "#008080",
    thistle: "#d8bfd8",
    tomato: "#ff6347",
    turquoise: "#40e0d0",
    violet: "#ee82ee",
    wheat: "#f5deb3",
    white: "#ffffff",
    whitesmoke: "#f5f5f5",
    yellow: "#ffff00",
    yellowgreen: "#9acd32",
  };

  return colorNames[c] || color;
};

// 将颜色与透明度(0-100)合成为 rgba 字符串 支持 #hex / rgb() / rgba() 输入
const withAlpha = (color: string | undefined, alpha = 100): string => {
  if (!color) return "transparent";
  const a = Math.max(0, Math.min(100, alpha)) / 100;
  const c = color.trim();
  if (c.startsWith("#")) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((ch) => ch + ch)
        .join("");
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if ([r, g, b].some((v) => isNaN(v))) return c;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const rgbaMatch = c.match(/rgba?\(([^)]+)\)/i);
  if (rgbaMatch) {
    const parts = rgbaMatch[1].split(",").map((p) => parseFloat(p.trim()));
    if (parts.length >= 3 && !parts.slice(0, 3).some((v) => isNaN(v))) {
      return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${a})`;
    }
  }
  return c;
};

export default {
  MAX_RECOMMEND_COLORS,
  RECOMMEND_COLOR_SLOTS,
  normalizeRecommendColor,
  getSlotDefaultColors,
  mergeRecommendColors,
  getColors,
  isDarkColor,
  isTransparent,
  getColorsByTheme,
  getNewDisplayValueColor,
  getGradientAutoColorList,
  getGradientTypes,
  getGradientColors,
  getGradientColor,
  getRangeGradientColors,
  getRangeGradientColors2,
  getColorByIndex,
  createGradientBg,
  colorToHex,
  withAlpha,
};

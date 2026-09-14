// 文本测量与编号工具
// 宽度测量基于离屏 canvas 的 measureText，无需向 DOM 插入临时节点。

import { max } from "lodash";

let measureCtx: CanvasRenderingContext2D | null = null;

/** 惰性获取离屏 canvas 的 2d 上下文 */
const getMeasureContext = (): CanvasRenderingContext2D | null => {
  if (measureCtx === null) {
    const canvas = document.createElement("canvas");
    measureCtx = canvas.getContext("2d");
  }
  return measureCtx;
};

/** 组装 canvas font 字符串 */
const toFontDecl = (
  fontSize: number,
  fontWeight?: number,
  fontFamily?: string,
) =>
  [fontWeight ? `${fontWeight}` : "", `${fontSize}px`, fontFamily || ""]
    .filter(Boolean)
    .join(" ");

/** 测量文本渲染宽度（px） */
function getTextWidth(
  text: string,
  fontSize: number,
  fontWeight?: number,
  fontFamily?: string,
) {
  const ctx = getMeasureContext();
  if (!ctx) {
    return 0;
  }
  ctx.font = toFontDecl(fontSize, fontWeight, fontFamily);
  return Math.ceil(ctx.measureText(text).width);
}

/** 取一组文本中的最大渲染宽度 */
function getMaxWidthInTexts(
  texts: string[],
  fontSize: number,
  fontWeight?: number,
  fontFamily?: string,
) {
  return max(
    texts.map((text) => getTextWidth(text, fontSize, fontWeight, fontFamily)),
  );
}

/** 提取字符串末尾连续数字，无数字返回 -1 */
function getTrailingDigits(str: string) {
  const matched = str.match(/\d+$/);
  return matched ? Number(matched[0]) : -1;
}

/** 以 prefixText 为前缀、texts 中已有编号为基准，生成下一个编号文本 */
function getNewText(texts: string[], prefixText: string) {
  const largest = texts.reduce((acc, text) => {
    if (!text.startsWith(prefixText)) {
      return acc;
    }
    return Math.max(acc, getTrailingDigits(text));
  }, 0);
  return `${prefixText}${largest + 1}`;
}

const LOWER_A_CODE = "a".charCodeAt(0); // 97
const LETTER_COUNT = 26;
const DIGIT_CHARS = "1234567890";

/** 序号转字母：26 以内映射 a-z，超出后追加进位数字 */
const getAToZCharByIndex = (index: number): string => {
  if (index < LETTER_COUNT) {
    return String.fromCharCode(LOWER_A_CODE + index);
  }
  return (
    String.fromCharCode(LOWER_A_CODE + (index % LETTER_COUNT)) +
    Math.floor(index / LETTER_COUNT)
  );
};

/** 在排除列表的基础上，取当前最大字母之后的下一个可用字母 */
const getNextAToZChar = (excludedChars?: string[]): string => {
  const excluded = excludedChars ?? [];
  if (excluded.length === 0 || excluded.length >= LETTER_COUNT) {
    return "a";
  }
  const maxCode = excluded.reduce((acc, ch) => {
    const code = ch.charCodeAt(0);
    return code > acc ? code : acc;
  }, LOWER_A_CODE - 1);
  // 从最大字符的下一个编码开始，跳过仍被占用的字母
  let candidate = maxCode + 1;
  while (excluded.includes(getAToZCharByIndex(candidate - LOWER_A_CODE))) {
    candidate += 1;
  }
  return getAToZCharByIndex(candidate - LOWER_A_CODE);
};

export default {
  getTextWidth,
  getMaxWidthInTexts,
  getNewText,
  getTrailingDigits,
  getNextAToZChar,
};

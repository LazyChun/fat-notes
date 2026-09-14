/**
 * 数值展示与精度处理工具
 */

import { isNil, round } from "lodash";

interface MagnitudeScale {
  threshold: number;
  divisor: number;
  suffix: string;
}

const MAGNITUDE_SCALES: MagnitudeScale[] = [
  { threshold: 1_000_000_000_000, divisor: 1_000_000_000_000, suffix: "万亿" },
  { threshold: 100_000_000, divisor: 100_000_000, suffix: "亿" },
  { threshold: 10_000, divisor: 10_000, suffix: "万" },
];

// 按中文数量级生成紧凑的数值文本 - AgentCode
const formatDisplayNumber = (
  value: number | undefined | null,
  unitSplit = "",
  precision = 2,
  isNoConversion?: boolean,
) => {
  if (isNil(value)) {
    return "--";
  }
  const isMinus = value < 0;
  if (isNoConversion) {
    return (isMinus ? "-" : "") + round(Math.abs(value), precision) + unitSplit;
  }

  const absoluteValue = Math.abs(value);
  const scale = MAGNITUDE_SCALES.find(
    ({ threshold }) => absoluteValue >= threshold,
  );
  if (scale) {
    const compactValue = round(absoluteValue / scale.divisor, precision);
    return `${isMinus ? "-" : ""}${compactValue}${scale.suffix}${unitSplit}`;
  }

  const minimumVisibleValue = 10 ** -precision;
  if (absoluteValue > 0 && absoluteValue < minimumVisibleValue) {
    return `< ${minimumVisibleValue}${unitSplit}`;
  }
  return `${isMinus ? "-" : ""}${round(absoluteValue, precision)}${unitSplit}`;
};

// 将秒数转换为便于阅读的时间单位 - AgentCode
export const formatTimeS = (value: number, precision = 2) => {
  const isMinus = value < 0;
  if (Math.abs(value) >= 3600 * 24) {
    const dValue = round(Math.abs(value) / (3600 * 24), precision);
    return dValue + " " + "d";
  } else if (Math.abs(value) >= 3600) {
    const hValue = round(Math.abs(value) / 3600, precision);
    return hValue + " " + "h";
  } else if (Math.abs(value) >= 60) {
    const minValue = round(Math.abs(value) / 60, precision);
    return minValue + " " + "min";
  } else if (Math.abs(value) < 1 / 10 ** precision && Math.abs(value) > 0) {
    return "< " + 1 / 10 ** precision + " " + "s";
  } else {
    return (isMinus ? "-" : "") + round(Math.abs(value), precision) + " " + "s";
  }
};

// 计算整数部分的十进制位数 - AgentCode
function countDigits(number: number) {
  if (number === 0) return 1;
  number = Math.abs(number);
  return Math.floor(Math.log10(number)) + 1;
}

// 获取小数部分的位数 - AgentCode
function precisionCount(value?: number) {
  const valueStr = String(value);
  return valueStr.split(".")?.[1]?.length || 0;
}

export default { countDigits, formatDisplayNumber, precisionCount };

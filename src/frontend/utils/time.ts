/*
 * @Author: lazychun
 * @Date: 2026-09-14 18:12:59
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 18:12:59
 */
import dayjs, { Dayjs, ManipulateType } from "dayjs";
import storage from "./storage";

const TIME_STORE_KEY = "time_store";
export const TIME_FORMAT = "YYYY-MM-DD HH:mm:ss";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const MONTH_MS = 30 * DAY_MS;
const YEAR_MS = 12 * MONTH_MS;

const ABSOLUTE_TIME_FORMATS = [
  "YYYY-MM-DD HH:mm:ss",
  "YYYY-MM-DD HH:mm",
  "YYYY-MM-DD",
  "YYYY-MM",
  "YYYY HH:mm",
  "YYYY",
  "HH:mm",
] as const;

const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: SECOND_MS,
  m: MINUTE_MS,
  h: HOUR_MS,
  d: DAY_MS,
  w: WEEK_MS,
  M: MONTH_MS,
  y: YEAR_MS,
};

const GRANULARITY_RULES: Array<{ maxDiffMs: number; granularity: number }> = [
  { maxDiffMs: 30 * MINUTE_MS, granularity: 15 * SECOND_MS },
  { maxDiffMs: 3 * HOUR_MS, granularity: MINUTE_MS },
  { maxDiffMs: DAY_MS, granularity: 10 * MINUTE_MS },
  { maxDiffMs: 7 * DAY_MS, granularity: HOUR_MS },
  { maxDiffMs: 14 * DAY_MS, granularity: 6 * HOUR_MS },
  { maxDiffMs: 6 * MONTH_MS, granularity: DAY_MS },
  { maxDiffMs: YEAR_MS, granularity: 2 * DAY_MS },
  { maxDiffMs: 2 * YEAR_MS, granularity: 4 * DAY_MS },
  { maxDiffMs: 5 * YEAR_MS, granularity: WEEK_MS },
];

const GRANULARITY_LABELS: Record<number, string> = {
  [15 * SECOND_MS]: "15s",
  [MINUTE_MS]: "1m",
  [10 * MINUTE_MS]: "10m",
  [HOUR_MS]: "1h",
  [6 * HOUR_MS]: "6h",
  [DAY_MS]: "1d",
  [2 * DAY_MS]: "2d",
  [4 * DAY_MS]: "4d",
  [WEEK_MS]: "1w",
};

const RELATIVE_TIME_PRESETS: Array<{ key: string; rTime: string }> = [
  { key: "time.recently.today", rTime: "/d" },
  { key: "time.recently.last15seconds", rTime: "-15s" },
  { key: "time.recently.last30seconds", rTime: "-30s" },
  { key: "time.recently.last1minutes", rTime: "-1m" },
  { key: "time.recently.last5minutes", rTime: "-5m" },
  { key: "time.recently.last10minutes", rTime: "-10m" },
  { key: "time.recently.last15minutes", rTime: "-15m" },
  { key: "time.recently.last30minutes", rTime: "-30m" },
  { key: "time.recently.last1hour", rTime: "-1h" },
  { key: "time.recently.last2hour", rTime: "-2h" },
  { key: "time.recently.last3hour", rTime: "-3h" },
  { key: "time.recently.last6hour", rTime: "-6h" },
  { key: "time.recently.last12hour", rTime: "-12h" },
  { key: "time.recently.last24hour", rTime: "-24h" },
  { key: "time.recently.last2days", rTime: "-2d" },
  { key: "time.recently.last3days", rTime: "-3d" },
  { key: "time.recently.last5days", rTime: "-5d" },
  { key: "time.recently.last7days", rTime: "-7d" },
  { key: "time.recently.last30days", rTime: "-30d" },
  { key: "time.recently.last90days", rTime: "-90d" },
  { key: "time.recently.last6months", rTime: "-6M" },
  { key: "time.recently.last1year", rTime: "-1y" },
  { key: "time.recently.yesterday", rTime: "-1d/d ~ /d" },
  { key: "time.recently.thisWeek", rTime: "/w" },
  { key: "time.recently.thisDayLastWeek", rTime: "-7d/d ~ -6d/d" },
  { key: "time.recently.previousWeek", rTime: "-1w/w ~ /w" },
  { key: "time.recently.thisMonth", rTime: "/M" },
  { key: "time.recently.previousMonth", rTime: "-1M/M ~ /M" },
  { key: "time.recently.thisYear", rTime: "/y" },
  { key: "time.recently.previousYear", rTime: "-1y/y ~ /y" },
];

const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];
const HAS_CHINESE_RE = /[\u4e00-\u9fa5]/;
const HAS_FRACTION_RE = /\.\d/;

type RangeValue<T> = [T, T];
type I18nText = (text: string) => string;
type TimeAction = {
  unit: ManipulateType;
  cycle?: number;
  isSubtract?: boolean;
  isStartOf?: boolean;
};

const now = () => dayjs().format(TIME_FORMAT);

const getLocalStorage = () => storage.createLocal(TIME_STORE_KEY);

export const isAbsoluteTime = (value: string) => /^\d[\d:-\s]+\d$/.test(value);

export const isRelativeTime = (value: string) =>
  /-?\d?\/?([Mdhmswy]+?)/.test(value);

const parseRelativeTime = (value: string): Dayjs | null => {
  if (!value) {
    return null;
  }

  const [unitString, originString] = value.split("/");
  const actions: TimeAction[] = [];

  if (unitString && !HAS_FRACTION_RE.test(unitString)) {
    const matches = [...unitString.matchAll(/-?(\d+?)([Mdhmswy]+?)/g)];
    const lastMatch = matches[matches.length - 1];
    const isAllMatch =
      !!lastMatch &&
      (lastMatch.index ?? 0) + lastMatch[0].length === unitString.length;

    if (isAllMatch) {
      matches.forEach((match) => {
        actions.push({
          unit: match[2] as ManipulateType,
          cycle: Number(match[1]),
          isSubtract: true,
        });
      });
    }
  }

  if (originString) {
    actions.push({ unit: originString as ManipulateType, isStartOf: true });
  }

  if (!actions.length) {
    return null;
  }

  return actions.reduce((date, item) => {
    if (item.isSubtract) {
      return date.subtract(item.cycle ?? 0, item.unit);
    }
    if (item.isStartOf) {
      return date.startOf(item.unit);
    }
    return date;
  }, dayjs());
};

const parseSingleAbbreviation = (value: string): Dayjs | null => {
  if (isAbsoluteTime(value)) {
    const date = dayjs(value, [...ABSOLUTE_TIME_FORMATS], true);
    return date.isValid() ? date : null;
  }
  if (isRelativeTime(value)) {
    return parseRelativeTime(value);
  }
  return null;
};

const parseShortcutValue = (value?: string): RangeValue<string> | null => {
  if (!value || HAS_CHINESE_RE.test(value)) {
    return null;
  }

  const mergedValue =
    !value.includes("now") && isRelativeTime(value) ? `${value} ~ now` : value;
  const [start, end] = mergedValue.split("~").map((item) => item.trim());
  const startDate = parseSingleAbbreviation(start);
  const endDate = end === "now" ? dayjs() : parseSingleAbbreviation(end);

  if (!startDate || !endDate) {
    return null;
  }

  return [startDate.format(TIME_FORMAT), endDate.format(TIME_FORMAT)];
};

const relativeTimeOptions = (i18nText: I18nText) =>
  RELATIVE_TIME_PRESETS.map(({ key, rTime }) => ({
    text: i18nText(key),
    rTime,
  }));

const getRelatvieTimeText = (i18nText: I18nText, value: string) => {
  const preset = RELATIVE_TIME_PRESETS.find((item) => item.rTime === value);
  return preset ? i18nText(preset.key) : undefined;
};

const getGranularity = (startTime?: string, endTime?: string) => {
  if (!startTime || !endTime) {
    return MONTH_MS;
  }

  const timeDiffMs =
    new Date(endTime).getTime() - new Date(startTime).getTime();
  const rule = GRANULARITY_RULES.find((item) => timeDiffMs <= item.maxDiffMs);
  return rule?.granularity ?? MONTH_MS;
};

const getTimeMs = (time: number, timeUnit: string) => {
  const unitMs = UNIT_MS[timeUnit];
  return unitMs === undefined ? undefined : time * unitMs;
};

const getUnitTime = (timeMs: number, unit: string) => {
  if (GRANULARITY_LABELS[timeMs]) {
    return GRANULARITY_LABELS[timeMs];
  }

  const unitMs = UNIT_MS[unit];
  if (unitMs === undefined) {
    return undefined;
  }

  return unit === "ms"
    ? `${timeMs}ms`
    : `${Math.round(timeMs / unitMs)}${unit}`;
};

const getInterval = (
  time: number,
  timeUnit: string,
  startTime?: string,
  endTime?: string,
) => {
  const minTime = getTimeMs(time, timeUnit);
  const granularity = getGranularity(startTime, endTime);
  if (minTime !== undefined && minTime >= granularity) {
    return `${time}${timeUnit}`;
  }
  return getUnitTime(granularity, timeUnit);
};

const padTwo = (value: number) => String(value).padStart(2, "0");

const format = (
  date: Date | string | number | null | undefined,
  fmt = TIME_FORMAT,
): string | null => {
  if (!date) {
    return "--";
  }

  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const tokens: Record<string, number> = {
    "M+": parsed.getMonth() + 1,
    "D+": parsed.getDate(),
    "h+": parsed.getHours() % 12 === 0 ? 12 : parsed.getHours() % 12,
    "H+": parsed.getHours(),
    "m+": parsed.getMinutes(),
    "s+": parsed.getSeconds(),
    "q+": Math.floor((parsed.getMonth() + 3) / 3),
    S: parsed.getMilliseconds(),
  };

  let result = fmt.replace(/(Y+)/, (matched) =>
    String(parsed.getFullYear()).slice(4 - matched.length),
  );

  result = result.replace(/(E+)/, (matched) => {
    const prefix = matched.length > 2 ? "星期" : matched.length > 1 ? "周" : "";
    return prefix + WEEKDAY_LABELS[parsed.getDay()];
  });

  Object.entries(tokens).forEach(([pattern, value]) => {
    result = result.replace(new RegExp(`(${pattern})`), (matched) =>
      matched.length === 1 ? String(value) : padTwo(value),
    );
  });

  return result;
};

export default {
  now,
  parseShortcutValue,
  relativeTimeOptions,
  getRelatvieTimeText,
  format,
  isAbsoluteTime,
  isRelativeTime,
  getLocalStorage,
  getGranularity,
  getTimeMs,
  getInterval,
  TIME_FORMAT,
};

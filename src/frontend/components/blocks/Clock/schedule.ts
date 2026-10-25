// 时钟任务的调度计算。只处理本地时间，不发请求。

export type ClockMode = "interval" | "cron" | "daily" | "once";

export type ClockIntervalUnit = "second" | "minute" | "hour";

export interface ClockInput {
  enabled?: boolean;
  autoStart?: boolean;
  mode?: string;
  interval?: number;
  intervalUnit?: string;
  cron?: string;
  time?: string;
  weekdays?: number[];
  onceAt?: string;
  maxRuns?: number;
  payload?: string;
}

export interface ClockConf {
  enabled: boolean;
  autoStart: boolean;
  mode: ClockMode;
  interval: number;
  intervalUnit: ClockIntervalUnit;
  cron: string;
  time: string;
  weekdays: number[];
  onceAt: string;
  maxRuns: number;
  payload: string;
}

export interface ClockRunState {
  startedAt: number;
  lastFiredAt: number;
  autoCount: number;
}

export interface ClockPlan {
  at: number | null;
  invalid?: boolean;
  unset?: boolean;
  expired?: boolean;
  done?: boolean;
  none?: boolean;
}

interface CronFields {
  minute: number[];
  hour: number[];
  dom: number[];
  month: number[];
  dow: number[];
  domWild: boolean;
  dowWild: boolean;
}

const UNIT_MS: Record<ClockIntervalUnit, number> = {
  second: 1000,
  minute: 60_000,
  hour: 3_600_000,
};

const DOW_NAMES: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const MODES: ClockMode[] = ["interval", "cron", "daily", "once"];
const UNITS: ClockIntervalUnit[] = ["second", "minute", "hour"];

type TextFn = (id: string, values?: Record<string, string | number>) => string;

const clampInt = (value: unknown, fallback: number, min: number, max: number) => {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const normalizeWeekdays = (days?: number[]) => {
  const set = new Set<number>();
  (days || []).forEach((day) => {
    const value = Number(day);
    if (Number.isInteger(value) && value >= 0 && value <= 6) {
      set.add(value);
    }
  });
  return [...set].sort((left, right) => left - right);
};

const normalizeTime = (value?: string) => {
  const matched = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
  if (!matched) return "09:00";
  const hour = Number(matched[1]);
  const minute = Number(matched[2]);
  if (hour > 23 || minute > 59) return "09:00";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
};

export const normalizeClock = (input?: ClockInput | null): ClockConf => {
  const mode = MODES.includes(input?.mode as ClockMode)
    ? (input?.mode as ClockMode)
    : "interval";
  const intervalUnit = UNITS.includes(input?.intervalUnit as ClockIntervalUnit)
    ? (input?.intervalUnit as ClockIntervalUnit)
    : "minute";
  return {
    enabled: input?.enabled !== false,
    autoStart: input?.autoStart !== false,
    mode,
    interval: clampInt(input?.interval, 5, 1, 100_000),
    intervalUnit,
    cron: String(input?.cron || "").trim() || "*/5 * * * *",
    time: normalizeTime(input?.time),
    weekdays: normalizeWeekdays(input?.weekdays),
    onceAt: String(input?.onceAt || "").trim(),
    maxRuns: clampInt(input?.maxRuns, 0, 0, 1_000_000),
    payload: String(input?.payload ?? ""),
  };
};

export const clockIntervalMs = (input?: ClockInput | null) => {
  const conf = normalizeClock(input);
  return conf.interval * UNIT_MS[conf.intervalUnit];
};

export const clockScheduleKey = (input?: ClockInput | null) => {
  const conf = normalizeClock(input);
  return [
    conf.mode,
    conf.interval,
    conf.intervalUnit,
    conf.cron,
    conf.time,
    conf.weekdays.join(","),
    conf.onceAt,
    conf.maxRuns,
  ].join("|");
};

const weekdayOrder = (day: number) => (day === 0 ? 7 : day);

export const formatClockSummary = (input: ClockInput | null | undefined, text: TextFn) => {
  const conf = normalizeClock(input);
  if (conf.mode === "interval") {
    if (conf.interval === 1) {
      return text(`block.clock.summary.every.${conf.intervalUnit}`);
    }
    return text("block.clock.summary.interval", {
      count: conf.interval,
      unit: text(`block.clock.unit.${conf.intervalUnit}`),
    });
  }
  if (conf.mode === "cron") return conf.cron;
  if (conf.mode === "daily") {
    if (!conf.weekdays.length) {
      return text("block.clock.summary.daily", { time: conf.time });
    }
    const days = [...conf.weekdays].sort(
      (left, right) => weekdayOrder(left) - weekdayOrder(right),
    );
    const label = days
      .map((day) => text(`block.clock.weekday.full.${day}`))
      .join(text("block.clock.weekday.sep"));
    return text("block.clock.summary.dailyDays", {
      days: label,
      time: conf.time,
    });
  }
  if (!conf.onceAt) return text("block.clock.summary.onceEmpty");
  return text("block.clock.summary.once", { time: conf.onceAt });
};

const tokenNumber = (token: string, kind: "num" | "month" | "dow") => {
  const text = token.trim().toLowerCase();
  if (!text) return null;
  if (kind === "month" && text in MONTH_NAMES) return MONTH_NAMES[text];
  if (kind === "dow" && text in DOW_NAMES) return DOW_NAMES[text];
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
};

const isWild = (field: string) => {
  const text = field.trim();
  return text === "*" || text === "?";
};

// 把 cron 的一格展开成命中的数字。周的 7 和 SUN 都按周日 0。
const expandField = (
  expr: string,
  min: number,
  max: number,
  kind: "num" | "month" | "dow",
) => {
  const values: number[] = [];
  const acceptMax = kind === "dow" ? 7 : max;
  const parts = expr.split(",");
  for (const partRaw of parts) {
    const part = partRaw.trim();
    if (!part) return null;
    const slash = part.split("/");
    if (slash.length > 2) return null;
    const range = slash[0];
    let step = 1;
    if (slash.length === 2) {
      if (!/^\d+$/.test(slash[1]) || Number(slash[1]) <= 0) return null;
      step = Number(slash[1]);
    }
    let start = min;
    let end = max;
    if (range === "*" || range === "?") {
      if (range === "?" && slash.length === 2) return null;
    } else if (range.includes("-")) {
      const pieces = range.split("-");
      if (pieces.length !== 2 || !pieces[0] || !pieces[1]) return null;
      const startValue = tokenNumber(pieces[0], kind);
      const endValue = tokenNumber(pieces[1], kind);
      if (startValue == null || endValue == null) return null;
      start = startValue;
      end = endValue;
    } else {
      const value = tokenNumber(range, kind);
      if (value == null) return null;
      start = value;
      end = slash.length === 2 ? max : value;
    }
    if (start < min || end > acceptMax || start > end) return null;
    for (let value = start; value <= end; value += step) {
      const normalized = kind === "dow" && value === 7 ? 0 : value;
      if (normalized < min || normalized > max) return null;
      values.push(normalized);
    }
  }
  if (!values.length) return null;
  return [...new Set(values)].sort((left, right) => left - right);
};

const parseCron = (expr: string): CronFields | null => {
  const parts = expr.trim().split(/\s+/);
  let body = parts;
  // 六段表达式带秒。卡片按分钟触发，只接受整分（秒为 0 或 *）的写法。
  if (parts.length === 6) {
    const seconds = expandField(parts[0], 0, 59, "num");
    if (!seconds?.includes(0)) return null;
    body = parts.slice(1);
  }
  if (body.length !== 5) return null;
  const minute = expandField(body[0], 0, 59, "num");
  const hour = expandField(body[1], 0, 23, "num");
  const dom = expandField(body[2], 1, 31, "num");
  const month = expandField(body[3], 1, 12, "month");
  const dow = expandField(body[4], 0, 6, "dow");
  if (!minute || !hour || !dom || !month || !dow) return null;
  return {
    minute,
    hour,
    dom,
    month,
    dow,
    domWild: isWild(body[2]),
    dowWild: isWild(body[4]),
  };
};

// 日和周都写了具体值时按标准 cron：满足任意一个即可。
const dayMatches = (fields: CronFields, dom: number, dow: number) => {
  const domOk = fields.dom.includes(dom);
  const dowOk = fields.dow.includes(dow);
  if (fields.domWild && fields.dowWild) return true;
  if (fields.domWild) return dowOk;
  if (fields.dowWild) return domOk;
  return domOk || dowOk;
};

const nextAbove = (values: number[], current: number) => {
  for (const value of values) {
    if (value > current) return value;
  }
  return null;
};

const firstMinuteAfter = (ms: number) => {
  const date = new Date(ms);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes() + 1,
    0,
    0,
  ).getTime();
};

const nextCron = (fields: CronFields, afterMs: number) => {
  let cursor = firstMinuteAfter(afterMs);
  const limit = cursor + 370 * 24 * 60 * 60 * 1000;
  let guard = 0;
  while (cursor < limit && guard < 20_000) {
    guard += 1;
    const current = cursor;
    const date = new Date(cursor);
    const month = date.getMonth() + 1;
    const dom = date.getDate();
    const dow = date.getDay();
    const hour = date.getHours();
    const minute = date.getMinutes();
    if (!fields.month.includes(month)) {
      const nextMonth = nextAbove(fields.month, month);
      cursor =
        nextMonth == null
          ? new Date(date.getFullYear() + 1, fields.month[0] - 1, 1, 0, 0, 0, 0).getTime()
          : new Date(date.getFullYear(), nextMonth - 1, 1, 0, 0, 0, 0).getTime();
    } else if (!dayMatches(fields, dom, dow)) {
      cursor = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1,
        0,
        0,
        0,
        0,
      ).getTime();
    } else if (!fields.hour.includes(hour)) {
      const nextHour = nextAbove(fields.hour, hour);
      cursor =
        nextHour == null
          ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0).getTime()
          : new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              nextHour,
              fields.minute[0],
              0,
              0,
            ).getTime();
    } else if (!fields.minute.includes(minute)) {
      const nextMinute = nextAbove(fields.minute, minute);
      if (nextMinute != null) {
        cursor = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          hour,
          nextMinute,
          0,
          0,
        ).getTime();
      } else {
        const nextHour = nextAbove(fields.hour, hour);
        cursor =
          nextHour == null
            ? new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate() + 1,
                0,
                0,
                0,
                0,
              ).getTime()
            : new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate(),
                nextHour,
                fields.minute[0],
                0,
                0,
              ).getTime();
      }
    } else {
      return cursor;
    }
    if (cursor <= current) cursor = current + 60_000;
  }
  return null;
};

const parseLocalDateTime = (text: string) => {
  const matched = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    text.trim(),
  );
  if (!matched) return null;
  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);
  const hour = Number(matched[4]);
  const minute = Number(matched[5]);
  const second = Number(matched[6] || 0);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }
  return date.getTime();
};

const nextDaily = (time: string, weekdays: number[], afterMs: number) => {
  const matched = /^(\d{2}):(\d{2})$/.exec(time);
  if (!matched) return null;
  const hour = Number(matched[1]);
  const minute = Number(matched[2]);
  const origin = new Date(afterMs);
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(
      origin.getFullYear(),
      origin.getMonth(),
      origin.getDate() + offset,
      hour,
      minute,
      0,
      0,
    );
    if (candidate.getTime() <= afterMs) continue;
    if (!weekdays.length || weekdays.includes(candidate.getDay())) {
      return candidate.getTime();
    }
  }
  return null;
};

const freshState = (now: number): ClockRunState => ({
  startedAt: now,
  lastFiredAt: 0,
  autoCount: 0,
});

// 下一次自动触发的时间。错过的周期不补发，避免页面恢复后连着打出一串事件。
export const nextFireAt = (
  input: ClockInput | null | undefined,
  now: number,
  state: ClockRunState,
): ClockPlan => {
  const conf = normalizeClock(input);
  if (conf.mode === "interval") {
    if (conf.maxRuns > 0 && state.autoCount >= conf.maxRuns) {
      return { at: null, done: true };
    }
    const intervalMs = clockIntervalMs(conf);
    const base = state.lastFiredAt || state.startedAt || now;
    let at = base + intervalMs;
    if (at <= now) at = now + intervalMs;
    return { at };
  }
  if (conf.mode === "once") {
    if (state.autoCount > 0) return { at: null, done: true };
    if (!conf.onceAt) return { at: null, unset: true };
    const at = parseLocalDateTime(conf.onceAt);
    if (at == null) return { at: null, invalid: true };
    if (at <= Math.max(now, state.lastFiredAt || 0)) {
      return { at: null, expired: true };
    }
    return { at };
  }
  if (conf.maxRuns > 0 && state.autoCount >= conf.maxRuns) {
    return { at: null, done: true };
  }
  const after = Math.max(now, state.lastFiredAt || 0);
  if (conf.mode === "daily") {
    const at = nextDaily(conf.time, conf.weekdays, after);
    return at == null ? { at: null, none: true } : { at };
  }
  const fields = parseCron(conf.cron);
  if (!fields) return { at: null, invalid: true };
  const at = nextCron(fields, after);
  return at == null ? { at: null, none: true } : { at };
};

// 未运行时的倒计时。固定间隔从锚点循环，方便配置预览看见节奏。
export const previewFireAt = (
  input: ClockInput | null | undefined,
  now: number,
  anchor: number,
): ClockPlan => {
  const conf = normalizeClock(input);
  if (conf.mode !== "interval") {
    return nextFireAt(input, now, freshState(now));
  }
  const intervalMs = clockIntervalMs(conf);
  const elapsed = Math.max(0, now - anchor);
  const mod = elapsed % intervalMs;
  const remain = mod === 0 ? intervalMs : intervalMs - mod;
  return { at: now + remain };
};

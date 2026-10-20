/**
 * 拼音搜索匹配（全拼 + 首字母，带缓存）
 * 例：「百分比」可被 "百分比"、"baifenbi"、"bfb" 命中
 */
import { pinyin } from "pinyin-pro";

interface PinyinKeys {
  /** 全拼（仅小写字母数字，如 "baifenbi"） */
  full: string;
  /** 首字母（如 "bfb"） */
  initials: string;
}

const pinyinKeysCache = new Map<string, PinyinKeys>();

const normalizeQuery = (query: string) =>
  query.trim().toLowerCase().replace(/\s+/g, "");

/** 生成文本的拼音检索键（全拼 + 首字母，带缓存；支持中英混排） */
export function getPinyinKeys(text: string): PinyinKeys {
  const cached = pinyinKeysCache.get(text);
  if (cached) return cached;
  const clean = (arr: string[]) =>
    arr
      .join("")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  let keys: PinyinKeys;
  try {
    const full = clean(
      pinyin(text, { toneType: "none", type: "array", nonZh: "consecutive" }),
    );
    const initials = clean(
      pinyin(text, {
        pattern: "first",
        toneType: "none",
        type: "array",
        nonZh: "consecutive",
      }),
    );
    keys = { full, initials };
  } catch {
    keys = { full: "", initials: "" };
  }
  pinyinKeysCache.set(text, keys);
  return keys;
}

/**
 * 拼音搜索匹配：query 可命中原文、全拼或拼音首字母。
 * 空 query 视为命中（便于 filter 短路前判断）。
 */
export function matchPinyin(text: string, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  if ((text || "").toLowerCase().includes(q)) return true;
  const keys = getPinyinKeys(text || "");
  return keys.full.includes(q) || keys.initials.includes(q);
}

/** 任一字段命中即返回 true */
export function matchAnyPinyin(
  texts: Array<string | undefined | null>,
  query: string,
): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  return texts.some((t) => matchPinyin(String(t || ""), q));
}

export type PinyinHitKind = "prefix" | "contains";

/**
 * 带层级的拼音命中：前缀（原文/全拼/首字母）优先于包含。
 * 用于全局搜索等需要评分的场景。
 */
export function matchPinyinHit(
  text: string,
  query: string,
): PinyinHitKind | null {
  const q = normalizeQuery(query);
  if (!q) return null;
  const raw = String(text || "");
  const lower = raw.toLowerCase();
  if (lower.startsWith(q)) return "prefix";
  if (lower.includes(q)) return "contains";
  const keys = getPinyinKeys(raw);
  if (keys.full.startsWith(q) || keys.initials.startsWith(q)) return "prefix";
  if (keys.full.includes(q) || keys.initials.includes(q)) return "contains";
  return null;
}

const pinyinMatch = {
  getPinyinKeys,
  matchPinyin,
  matchAnyPinyin,
  matchPinyinHit,
};

export default pinyinMatch;

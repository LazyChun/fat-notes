/*
 * @Author: lazychun
 * @Date: 2026-09-14 18:03:37
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 18:03:37
 */

import { cloneDeep } from "lodash";

interface ParseConfig {
  /** 解析失败时的返回值 */
  fallback?: unknown;
  /** 日志级别：error 打印错误堆栈，info 仅提示原文 */
  log?: "info" | "error";
  /** 为 true 时解析失败返回 undefined 而不是 fallback */
  strict?: boolean;
}

/** 按配置创建一个容错解析器（返回结构由调用方自行断言） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const makeParser = (config: ParseConfig): ((text?: string | null) => any) => {
  const { fallback = {}, log = "info", strict = false } = config;
  return (text) => {
    if (!text) {
      return strict ? undefined : fallback;
    }
    try {
      return JSON.parse(text);
    } catch (err) {
      if (log === "error") {
        console.error("JSON 解析失败: " + text, err);
      } else {
        console.info("JSON 解析失败: " + text);
      }
      return strict ? undefined : fallback;
    }
  };
};

/** 容错解析为对象（失败返回 {}） */
const toJson = makeParser({ fallback: {} }) as (
  text?: string | null,
) => Record<string, unknown>;

/** 容错解析为数组（失败返回 []） */
const toJsonArr = makeParser({ fallback: [] }) as (
  text?: string | null,
) => unknown[];

/**
 * 递归合并数组/对象：数组只保留合并后的首个元素，
 * 对象逐层递归处理，用于结构归一化场景。
 * 返回结构由调用方自行断言。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mergeChildrenToOne = (source: object | object[]): any => {
  const isPlainObject = (v: unknown): v is Record<string, unknown> =>
    v !== null && typeof v === "object" && !Array.isArray(v);

  const normalize = (input: unknown): unknown => {
    if (Array.isArray(input)) {
      if (input.length === 0) {
        return [];
      }
      const headItem = cloneDeep(input[0]);
      if (isPlainObject(headItem)) {
        // 后续元素仅补充首元素缺失的字段
        input.slice(1).forEach((entry) => {
          if (isPlainObject(entry)) {
            Object.entries(entry).forEach(([k, v]) => {
              if (headItem[k] === undefined) {
                headItem[k] = cloneDeep(v);
              }
            });
          }
        });
        Object.keys(headItem).forEach((k) => {
          headItem[k] = normalize(headItem[k]);
        });
        return [headItem];
      }
      return [normalize(headItem)];
    }
    if (isPlainObject(input)) {
      const copied = cloneDeep(input);
      Object.keys(copied).forEach((k) => {
        copied[k] = normalize(copied[k]);
      });
      return copied;
    }
    return input;
  };
  return normalize(source);
};

export default {
  toJson,
  toJsonArr,
  mergeChildrenToOne,
};

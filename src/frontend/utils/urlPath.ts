/*
 * @Author: lazychun
 * @Date: 2026-09-13 22:30:19
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 02:53:30
 */
// 地址栏参数读写工具
// 基于 URL / URLSearchParams 原生 API 实现，替代手写正则解析。

import { isString } from "lodash";

export interface ParamItem {
  index: number;
  key: string;
  value: string;
}

const getUrlParams = (url: string | undefined): ParamItem[] => {
  if (!url) {
    return [];
  }
  let search = "";
  try {
    search = new URL(url, window.location.origin).search;
  } catch {
    const qIndex = url.indexOf("?");
    search = qIndex >= 0 ? url.slice(qIndex) : "";
  }
  const entries = Array.from(new URLSearchParams(search).entries());
  return entries.map(([key, value], index) => ({ key, value, index }));
};

/** 将参数列表回写为 url（无参数时去掉查询段） */
const paramsListToUrl = (list: ParamItem[], urlVal?: string) => {
  const base = (urlVal || "").split("?")[0];
  if (list.length === 0) {
    return base;
  }
  const query = list.map((item) => `${item.key}=${item.value}`).join("&");
  return `${base}?${query}`;
};

/** 将参数对象编码为查询串；isUrlParams 为 true 时对 % 做二次编码 */
function getResolvedParams(
  params: { [key: string]: string },
  isUrlParams?: boolean,
) {
  return Object.entries(params)
    .map(([key, raw]) => {
      const encoded = isUrlParams
        ? encodeURIComponent(String(raw).replace(/%/g, "%25"))
        : encodeURIComponent(raw);
      return `${key}=${encoded}`;
    })
    .join("&");
}

const buildUrl = (
  path: string,
  params?: string | { [key: string]: string },
) => {
  if (isString(params)) {
    return `${path}?${params}`;
  }
  if (params) {
    return `${path}?${getResolvedParams(params, true)}`;
  }
  return path;
};

const open = (path: string, params?: string | { [key: string]: string }) => {
  window.open(buildUrl(path, params));
};

const push = (path: string, params?: string | { [key: string]: string }) => {
  window.open(buildUrl(path, params), "_blank");
};

export default {
  getUrlParams,
  open,
  push,
  paramsListToUrl,
};

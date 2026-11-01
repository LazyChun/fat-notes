/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:43:31
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:43:31
 */
import axios from "axios";
import { getServerBase } from "./serverInfo";

const LOCALE_STORAGE_KEY = "locale";

// 本机 UI 与 API 使用不同端口，统一允许 axios 携带 HttpOnly 鉴权 Cookie - By AICode
axios.defaults.withCredentials = true;

export const getRequestLocale = (): string => {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY) === "en_US" ? "en_US" : "zh_CN";
  } catch {
    return "zh_CN";
  }
};

axios.interceptors.request.use((config) => {
  config.headers["X-Locale"] = getRequestLocale();
  return config;
});

interface AxiosResp<T> {
  data: Resp<T>;
}

// get 请求
const get = async <T>(url: string, params?: object) => {
  let resp: AxiosResp<T> = {
    data: { code: 200, message: "error", data: undefined, isOk: false },
  };
  const normalizedUrl = url.startsWith("/") ? url.slice(1) : url;
  if (normalizedUrl.startsWith("app") || normalizedUrl.startsWith("auth")) {
    resp = await axios.get<Resp<T>>(getServerBase() + "/" + normalizedUrl, {
      params,
    });
  } else {
    resp = await axios.get<Resp<T>>(url, { params });
  }
  return resp.data;
};

// post 请求
const post = async <T>(url: string, params?: object | FormData) => {
  let resp: AxiosResp<T> = {
    data: { code: 200, message: "error", data: undefined, isOk: false },
  };
  const normalizedUrl = url.startsWith("/") ? url.slice(1) : url;
  if (normalizedUrl.startsWith("app") || normalizedUrl.startsWith("auth")) {
    resp = await axios.post<Resp<T>>(
      getServerBase() + "/" + normalizedUrl,
      params || {},
    );
  } else {
    resp = await axios.post<Resp<T>>(url, params);
  }
  return resp.data;
};

// post 流式请求，返回可迭代对象
const postStream = (url: string, params?: object | FormData) => {
  const normalizedUrl = url.startsWith("/") ? url.slice(1) : url;
  const fullUrl =
    normalizedUrl.startsWith("app") || normalizedUrl.startsWith("auth")
      ? getServerBase() + "/" + normalizedUrl
      : url;

  let readerRef: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let cancelled = false;
  // 复用同一个 TextDecoder 实例，确保跨 chunk 的多字节 UTF-8 字符不会被截断
  // （否则中文等 3 字节字符跨块时会出现 \uFFFD 乱码）
  const decoder = new TextDecoder("utf-8");

  const start = async () => {
    const response = await fetch(fullUrl, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Locale": getRequestLocale(),
      },
      body: JSON.stringify(params || {}),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    readerRef = response.body!.getReader();
    return readerRef;
  };

  const readerPromise = start();

  return {
    async next(): Promise<{ done: boolean; value: string }> {
      if (cancelled) {
        return { done: true, value: "" };
      }

      try {
        const reader = await readerPromise;
        const { done, value } = await reader.read();

        if (done || cancelled) {
          // 流结束时 flush 解码器中残留的字节
          const tail = decoder.decode();
          return { done: true, value: tail };
        }

        const text = decoder.decode(value, { stream: true });
        return { done: false, value: text };
      } catch (e) {
        return { done: true, value: "" };
      }
    },
    cancel() {
      cancelled = true;
      if (readerRef) {
        readerRef.cancel();
      }
    },
  };
};

// put 请求
const put = async <T>(url: string, params?: object) => {
  let resp: AxiosResp<T> = {
    data: { code: 200, message: "error", data: undefined, isOk: false },
  };
  const normalizedUrl = url.startsWith("/") ? url.slice(1) : url;
  if (normalizedUrl.startsWith("app") || normalizedUrl.startsWith("auth")) {
    resp = await axios.put<Resp<T>>(
      getServerBase() + "/" + normalizedUrl,
      params || {},
    );
  } else {
    resp = await axios.put<Resp<T>>(url, params);
  }
  return resp.data;
};

// delete 请求
const del = async <T>(url: string, params?: object) => {
  let resp: AxiosResp<T> = {
    data: { code: 200, message: "error", data: undefined, isOk: false },
  };
  const normalizedUrl = url.startsWith("/") ? url.slice(1) : url;
  if (normalizedUrl.startsWith("app") || normalizedUrl.startsWith("auth")) {
    resp = await axios.delete<Resp<T>>(getServerBase() + "/" + normalizedUrl, {
      params,
    });
  } else {
    resp = await axios.delete<Resp<T>>(url, { params });
  }
  return resp.data;
};

export default { get, post, put, delete: del, postStream };

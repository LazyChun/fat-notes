/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:26:23
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-17 10:00:00
 */
import { createSlice } from "@reduxjs/toolkit";

// 语言持久化 key（与 authSlice 的 token 持久化方式保持一致）
const LOCALE_STORAGE_KEY = "locale";
// 支持的语言列表
export const SUPPORTED_LOCALES = ["zh_CN", "en_US"] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

// 从 localStorage 读取初始语言，非法值回退中文
const getInitialLocale = (): AppLocale => {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  return (SUPPORTED_LOCALES as readonly string[]).includes(stored || "")
    ? (stored as AppLocale)
    : "zh_CN";
};

export const settingsSlice = createSlice({
  name: "settings",
  initialState: {
    locale: getInitialLocale(),
  },
  reducers: {
    // 设置语言
    changeLanguage: (state, action) => {
      const locale = action.payload as AppLocale;
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
        return;
      }
      state.locale = locale;
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    },
  },
});

export const { changeLanguage } = settingsSlice.actions;
export default settingsSlice.reducer;

/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:26:23
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-17 10:00:00
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { requests } from "utils";

// 语言持久化 key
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

export const fetchRecommendColors = createAsyncThunk<
  Record<string, string[]>,
  void
>("settings/fetchRecommendColors", async () => {
  const resp = await requests.get<{ colors: Record<string, string[]> }>(
    "app/system/recommendColors",
  );
  if (!resp.isOk) {
    throw new Error(resp.message || "Request failed");
  }
  return resp.data?.colors || {};
});

export const saveRecommendColors = createAsyncThunk<
  Record<string, string[]>,
  Record<string, string[]>
>("settings/saveRecommendColors", async (colors) => {
  const resp = await requests.post<{ colors: Record<string, string[]> }>(
    "app/system/setRecommendColors",
    { colors },
  );
  if (!resp.isOk) {
    throw new Error(resp.message || "Request failed");
  }
  return resp.data?.colors || {};
});

export const settingsSlice = createSlice({
  name: "settings",
  initialState: {
    locale: getInitialLocale(),
    recommendColors: {} as Record<string, string[]>,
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
  extraReducers: (builder) => {
    builder.addCase(fetchRecommendColors.fulfilled, (state, action) => {
      state.recommendColors = action.payload;
    });
    builder.addCase(saveRecommendColors.fulfilled, (state, action) => {
      state.recommendColors = action.payload;
    });
  },
});

export const { changeLanguage } = settingsSlice.actions;
export default settingsSlice.reducer;

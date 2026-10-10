/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:26:23
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-17 10:00:00
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { requests, componentStyle } from "utils";
import type { ComponentStyle } from "@/utils/componentStyle";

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

// 预览模式持久化 key
const PREVIEW_MODE_STORAGE_KEY = "previewMode";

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

export const fetchShowEventLinkLines = createAsyncThunk<boolean, void>(
  "settings/fetchShowEventLinkLines",
  async () => {
    const resp = await requests.get<{ show: boolean }>(
      "app/system/eventLinkLines",
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "Request failed");
    }
    return resp.data?.show !== false;
  },
);

export const saveShowEventLinkLines = createAsyncThunk<boolean, boolean>(
  "settings/saveShowEventLinkLines",
  async (show) => {
    const resp = await requests.post<{ show: boolean }>(
      "app/system/setEventLinkLines",
      { show },
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "Request failed");
    }
    return resp.data?.show !== false;
  },
);

// 新建卡片读取的是 utils 中的默认样式，请求成功后同步过去
export const fetchComponentStyle = createAsyncThunk<ComponentStyle, void>(
  "settings/fetchComponentStyle",
  async () => {
    const resp = await requests.get<{ style: ComponentStyle }>(
      "app/system/componentStyle",
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "Request failed");
    }
    const style = resp.data?.style || {};
    componentStyle.setSavedStyle(style);
    return style;
  },
);

export const saveComponentStyle = createAsyncThunk<
  ComponentStyle,
  ComponentStyle
>("settings/saveComponentStyle", async (style) => {
  const resp = await requests.post<{ style: ComponentStyle }>(
    "app/system/setComponentStyle",
    { style },
  );
  if (!resp.isOk) {
    throw new Error(resp.message || "Request failed");
  }
  const saved = resp.data?.style || {};
  componentStyle.setSavedStyle(saved);
  return saved;
});

export const settingsSlice = createSlice({
  name: "settings",
  initialState: {
    locale: getInitialLocale(),
    recommendColors: {} as Record<string, string[]>,
    componentStyle: {} as ComponentStyle,
    showEventLinkLines: true,
    // 预览模式：卡片只渲染，不可编辑
    previewMode: localStorage.getItem(PREVIEW_MODE_STORAGE_KEY) === "1",
  },
  reducers: {
    // 切换正常/预览模式
    setPreviewMode: (state, action) => {
      const previewMode = !!action.payload;
      state.previewMode = previewMode;
      localStorage.setItem(PREVIEW_MODE_STORAGE_KEY, previewMode ? "1" : "0");
    },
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
    builder.addCase(fetchComponentStyle.fulfilled, (state, action) => {
      state.componentStyle = action.payload;
    });
    builder.addCase(saveComponentStyle.fulfilled, (state, action) => {
      state.componentStyle = action.payload;
    });
    builder.addCase(fetchShowEventLinkLines.fulfilled, (state, action) => {
      state.showEventLinkLines = action.payload;
    });
    builder.addCase(saveShowEventLinkLines.pending, (state, action) => {
      state.showEventLinkLines = action.meta.arg;
    });
    builder.addCase(saveShowEventLinkLines.fulfilled, (state, action) => {
      state.showEventLinkLines = action.payload;
    });
    builder.addCase(saveShowEventLinkLines.rejected, (state, action) => {
      state.showEventLinkLines = !action.meta.arg;
    });
  },
});

export const { changeLanguage, setPreviewMode } = settingsSlice.actions;
export default settingsSlice.reducer;

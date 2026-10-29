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

export interface BigScreenCarousel {
  id: string;
  name: string;
  interval: number;
  fileIds: string[];
}

export interface BigScreenConfig {
  previewEnabled: boolean;
  carouselEnabled: boolean;
  carousels: BigScreenCarousel[];
}

export type BigScreenMode = "off" | "preview" | "carousel";

const EMPTY_BIG_SCREEN: BigScreenConfig = {
  previewEnabled: false,
  carouselEnabled: false,
  carousels: [],
};

export const fetchBigScreen = createAsyncThunk<BigScreenConfig, void>(
  "settings/fetchBigScreen",
  async () => {
    const resp = await requests.get<BigScreenConfig>("app/system/bigScreen");
    if (!resp.isOk || !resp.data) {
      throw new Error(resp.message || "Request failed");
    }
    return resp.data;
  },
);

export const saveBigScreen = createAsyncThunk<
  BigScreenConfig,
  BigScreenConfig
>("settings/saveBigScreen", async (config) => {
  const resp = await requests.post<BigScreenConfig>(
    "app/system/setBigScreen",
    config,
  );
  if (!resp.isOk || !resp.data) {
    throw new Error(resp.message || "Request failed");
  }
  return resp.data;
});

export interface FileExportConfig {
  pdfEnabled: boolean;
  imageEnabled: boolean;
}

const EMPTY_FILE_EXPORT: FileExportConfig = {
  pdfEnabled: false,
  imageEnabled: false,
};

export const fetchFileExport = createAsyncThunk<FileExportConfig, void>(
  "settings/fetchFileExport",
  async () => {
    const resp = await requests.get<FileExportConfig>("app/system/fileExport");
    if (!resp.isOk || !resp.data) {
      throw new Error(resp.message || "Request failed");
    }
    return resp.data;
  },
);

export const saveFileExport = createAsyncThunk<
  FileExportConfig,
  FileExportConfig
>("settings/saveFileExport", async (config) => {
  const resp = await requests.post<FileExportConfig>(
    "app/system/setFileExport",
    config,
  );
  if (!resp.isOk || !resp.data) {
    throw new Error(resp.message || "Request failed");
  }
  return resp.data;
});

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
    bigScreen: EMPTY_BIG_SCREEN,
    fileExport: EMPTY_FILE_EXPORT,
    // 当前是否处于大屏展示。off 为普通界面，preview 为当前仪表，carousel 为轮播
    bigScreenMode: "off" as BigScreenMode,
    bigScreenCarouselId: "",
    bigScreenIndex: 0,
  },
  reducers: {
    enterBigScreenPreview: (state) => {
      state.bigScreenMode = "preview";
      state.bigScreenCarouselId = "";
      state.bigScreenIndex = 0;
    },
    enterBigScreenCarousel: (state, action) => {
      state.bigScreenMode = "carousel";
      state.bigScreenCarouselId = String(action.payload || "");
      state.bigScreenIndex = 0;
    },
    exitBigScreen: (state) => {
      state.bigScreenMode = "off";
      state.bigScreenCarouselId = "";
      state.bigScreenIndex = 0;
    },
    setBigScreenIndex: (state, action) => {
      const index = Number(action.payload);
      state.bigScreenIndex = Number.isFinite(index) && index >= 0 ? index : 0;
    },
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
    builder.addCase(fetchBigScreen.fulfilled, (state, action) => {
      state.bigScreen = action.payload;
    });
    builder.addCase(saveBigScreen.pending, (state, action) => {
      state.bigScreen = action.meta.arg;
    });
    builder.addCase(saveBigScreen.fulfilled, (state, action) => {
      state.bigScreen = action.payload;
    });
    builder.addCase(fetchFileExport.fulfilled, (state, action) => {
      state.fileExport = action.payload;
    });
    builder.addCase(saveFileExport.pending, (state, action) => {
      state.fileExport = action.meta.arg;
    });
    builder.addCase(saveFileExport.fulfilled, (state, action) => {
      state.fileExport = action.payload;
    });
  },
});

export const {
  changeLanguage,
  setPreviewMode,
  enterBigScreenPreview,
  enterBigScreenCarousel,
  exitBigScreen,
  setBigScreenIndex,
} = settingsSlice.actions;
export default settingsSlice.reducer;

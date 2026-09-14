/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:46:14
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:46:14
 */
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { requests } from "utils";

export interface ContentSearchMatch {
  start: number;
  end: number;
}

export interface ContentSearchMatchedField {
  field: string;
  line: number;
  text: string;
  matches: ContentSearchMatch[];
}

export interface ContentSearchResult {
  boardId: string;
  boardName: string;
  widgetId: string;
  widgetType: string;
  widgetName: string;
  matchedFields: ContentSearchMatchedField[];
}

export interface ContentSearchState {
  keyword: string;
  replaceText: string;
  showReplaceInput: boolean;
  filesInclude: string;
  filesExclude: string;
  matchCase: boolean;
  useRegex: boolean;
  matchWholeWord: boolean;
  results: ContentSearchResult[];
  loading: boolean;
  error: string | null;
  expandedKeys: string[];
}

const initialState: ContentSearchState = {
  keyword: "",
  replaceText: "",
  showReplaceInput: false,
  filesInclude: "",
  filesExclude: "",
  matchCase: false,
  useRegex: false,
  matchWholeWord: false,
  results: [],
  loading: false,
  error: null,
  expandedKeys: [],
};

export const fetchContentSearch = createAsyncThunk(
  "contentSearch/fetch",
  async (arg: void, { getState }) => {
    const state = getState() as any;
    const {
      keyword,
      filesInclude,
      filesExclude,
      matchCase,
      useRegex,
      matchWholeWord,
    } = state.contentSearch;
    if (!keyword) {
      return [];
    }
    const response = await requests.post<ContentSearchResult[]>(
      "/app/search/content",
      {
        keyword,
        filesInclude,
        filesExclude,
        matchCase,
        useRegex,
        matchWholeWord,
      },
    );
    if (!response.isOk) {
      throw new Error(response.message || "Search failed");
    }
    return Array.isArray(response.data) ? response.data : [];
  },
);

const contentSearchSlice = createSlice({
  name: "contentSearch",
  initialState,
  reducers: {
    setKeyword(state, action: PayloadAction<string>) {
      state.keyword = action.payload;
    },
    setReplaceText(state, action: PayloadAction<string>) {
      state.replaceText = action.payload;
    },
    setShowReplaceInput(state, action: PayloadAction<boolean>) {
      state.showReplaceInput = action.payload;
    },
    setFilesInclude(state, action: PayloadAction<string>) {
      state.filesInclude = action.payload;
    },
    setFilesExclude(state, action: PayloadAction<string>) {
      state.filesExclude = action.payload;
    },
    setMatchCase(state, action: PayloadAction<boolean>) {
      state.matchCase = action.payload;
    },
    setUseRegex(state, action: PayloadAction<boolean>) {
      state.useRegex = action.payload;
    },
    setMatchWholeWord(state, action: PayloadAction<boolean>) {
      state.matchWholeWord = action.payload;
    },
    setExpandedKeys(state, action: PayloadAction<string[]>) {
      state.expandedKeys = action.payload;
    },
    clearResults(state) {
      state.results = [];
      state.expandedKeys = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchContentSearch.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchContentSearch.fulfilled, (state, action) => {
      state.loading = false;
      state.results = action.payload;
    });
    builder.addCase(fetchContentSearch.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || "Search failed";
    });
  },
});

export const {
  setKeyword,
  setReplaceText,
  setShowReplaceInput,
  setFilesInclude,
  setFilesExclude,
  setMatchCase,
  setUseRegex,
  setMatchWholeWord,
  clearResults,
  setExpandedKeys,
} = contentSearchSlice.actions;

export default contentSearchSlice.reducer;

import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface PageFindState {
  visible: boolean;
  keyword: string;
  matchCase: boolean;
  currentIndex: number;
  matchCount: number;
}

const initialState: PageFindState = {
  visible: false,
  keyword: "",
  matchCase: false,
  currentIndex: 0,
  matchCount: 0,
};

const findSlice = createSlice({
  name: "pageFind",
  initialState,
  reducers: {
    onOpenFind: (
      state,
      action: PayloadAction<{ keyword?: string } | undefined>,
    ) => {
      state.visible = true;
      const keyword = action.payload?.keyword;
      if (typeof keyword === "string") {
        state.keyword = keyword;
      }
      // 重新打开时从第一个匹配开始
      state.currentIndex = 0;
    },
    onCloseFind: (state) => {
      state.visible = false;
      state.currentIndex = 0;
      state.matchCount = 0;
    },
    onSetFindKeyword: (state, action: PayloadAction<string>) => {
      state.keyword = action.payload;
      state.currentIndex = 0;
    },
    onSetFindMatchCase: (state, action: PayloadAction<boolean>) => {
      state.matchCase = !!action.payload;
      state.currentIndex = 0;
    },
    onSetFindMatchMeta: (
      state,
      action: PayloadAction<{ matchCount: number; currentIndex: number }>,
    ) => {
      state.matchCount = action.payload.matchCount;
      state.currentIndex = action.payload.currentIndex;
    },
    onFindNext: (state) => {
      if (state.matchCount <= 0) return;
      state.currentIndex = (state.currentIndex + 1) % state.matchCount;
    },
    onFindPrev: (state) => {
      if (state.matchCount <= 0) return;
      state.currentIndex =
        (state.currentIndex - 1 + state.matchCount) % state.matchCount;
    },
  },
});

export const {
  onOpenFind,
  onCloseFind,
  onSetFindKeyword,
  onSetFindMatchCase,
  onSetFindMatchMeta,
  onFindNext,
  onFindPrev,
} = findSlice.actions;

export default findSlice.reducer;

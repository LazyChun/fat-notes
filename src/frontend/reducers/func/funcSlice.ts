/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:36:44
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:36:44
 */
import {
  createSlice,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";

export const funcSlice = createSlice<
  FuncState.Value,
  SliceCaseReducers<FuncState.Value>,
  string,
  SliceSelectors<FuncState.Value>
>({
  name: "func",
  initialState: {
    activeFuncId: "",
    tabs: [],
    funcsListLoading: false,
    funcsListItems: [],
    funcsFilterValue: {
      searchText: "",
      tags: [],
    },
  },
  reducers: {
    setFuncsListLoading: (state, action) => {
      state.funcsListLoading = action.payload;
    },
    setFuncsListItems: (state, action) => {
      state.funcsListItems = action.payload;
    },
    setFuncsFilterValue: (state, action) => {
      state.funcsFilterValue = action.payload;
    },
    onSelectFunc: (state, action) => {
      const payload = action.payload as FuncState.FuncTab;
      const funcId = String(payload?.funcId || "").trim();
      if (!funcId) {
        return;
      }
      const existed = state.tabs.find((t) => t.funcId === funcId);
      if (!existed) {
        state.tabs = state.tabs.concat(payload);
      } else {
        const updated = state.tabs.map((t) => {
          if (t.funcId === funcId) {
            return { ...t, ...payload };
          }
          return t;
        });
        state.tabs = updated;
      }
      state.activeFuncId = funcId;
    },
    onOpenFuncInActiveTab: (state, action) => {
      const payload = action.payload as FuncState.FuncTab;
      const funcId = String(payload?.funcId || "").trim();
      if (!funcId) {
        return;
      }
      const existedIdx = state.tabs.findIndex((t) => t.funcId === funcId);
      if (existedIdx >= 0) {
        state.activeFuncId = funcId;
        return;
      }
      const activeIdx = state.tabs.findIndex(
        (t) => t.funcId === state.activeFuncId,
      );
      const replaceIdx =
        activeIdx >= 0 ? activeIdx : state.tabs.length ? 0 : -1;
      if (replaceIdx < 0) {
        state.tabs = state.tabs.concat(payload);
        state.activeFuncId = funcId;
        return;
      }
      const nextTabs = state.tabs.slice();
      nextTabs[replaceIdx] = payload;
      state.tabs = nextTabs;
      state.activeFuncId = funcId;
    },
    onActiveFuncTab: (state, action) => {
      state.activeFuncId = action.payload;
    },
    onCloseFuncTab: (state, action) => {
      const funcId = action.payload;
      const tabs = state.tabs;
      const idx = tabs.findIndex((t) => t.funcId === funcId);
      if (idx < 0) {
        return;
      }
      const nextTabs = tabs.filter((t) => t.funcId !== funcId);
      let nextActive = state.activeFuncId;
      if (nextActive === funcId) {
        const fallback =
          nextTabs[idx - 1] || nextTabs[idx] || nextTabs[nextTabs.length - 1];
        nextActive = fallback?.funcId || "";
      }
      state.tabs = nextTabs;
      state.activeFuncId = nextActive;
    },
    onReorderFuncTab: (state, action) => {
      const payload = action.payload as {
        fromFuncId: string;
        toFuncId: string;
      };
      const fromFuncId = String(payload?.fromFuncId || "").trim();
      const toFuncId = String(payload?.toFuncId || "").trim();
      if (!fromFuncId || !toFuncId || fromFuncId === toFuncId) {
        return;
      }
      const fromIdx = state.tabs.findIndex((t) => t.funcId === fromFuncId);
      const toIdx = state.tabs.findIndex((t) => t.funcId === toFuncId);
      if (fromIdx < 0 || toIdx < 0) {
        return;
      }
      const nextTabs = state.tabs.slice();
      const [moved] = nextTabs.splice(fromIdx, 1);
      nextTabs.splice(toIdx, 0, moved);
      state.tabs = nextTabs;
    },
  },
});

export const {
  onSelectFunc,
  onOpenFuncInActiveTab,
  onActiveFuncTab,
  onCloseFuncTab,
  onReorderFuncTab,
  setFuncsListLoading,
  setFuncsListItems,
  setFuncsFilterValue,
} = funcSlice.actions;

export default funcSlice.reducer;

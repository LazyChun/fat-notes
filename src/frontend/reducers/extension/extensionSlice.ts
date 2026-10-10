import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { get } from "lodash";

export const onLoadMyFuncs = createAsyncThunk(
  "extension/loadMyFuncs",
  async () => {
    const resp = await $.get<ExtensionState.MyFuncItem[]>("app/func/listFuncs");
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

export const onLoadMyWorkFlows = createAsyncThunk(
  "extension/loadMyWorkFlows",
  async () => {
    const resp = await $.post<ExtensionState.MyWorkFlowItem[]>(
      "app/flow/getFlows",
      {},
    );
    if (resp.isOk) {
      return resp.data;
    } else {
      console.error(resp.message);
      return [];
    }
  },
);

export const extensionSlice = createSlice<
  ExtensionState.Value,
  SliceCaseReducers<ExtensionState.Value>,
  string,
  SliceSelectors<ExtensionState.Value>
>({
  name: "extension",
  initialState: {
    activeCatalogKey: "fathub.plugins",
    catalogRevision: 0,
    collectionsRevision: 0,
    myFuncsLoading: false,
    myFuncsList: [],
    myFuncsFilterValue: {
      searchText: "",
      tags: [],
    },
    myWorkFlowsLoading: false,
    myWorkFlowsList: [],
    myWorkFlowsFilterValue: {
      searchText: "",
      tags: [],
    },
  },
  reducers: {
    setActiveCatalogKey: (state, action) => {
      state.activeCatalogKey = action.payload;
    },
    bumpCatalogRevision: (state) => {
      state.catalogRevision += 1;
    },
    bumpCollectionsRevision: (state) => {
      state.collectionsRevision += 1;
    },
    setMyFuncsFilterValue: (state, action) => {
      state.myFuncsFilterValue = action.payload;
    },
    setMyWorkFlowsFilterValue: (state, action) => {
      state.myWorkFlowsFilterValue = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onLoadMyFuncs.pending, (state) => {
        state.myFuncsLoading = true;
      })
      .addCase(onLoadMyFuncs.fulfilled, (state, action) => {
        state.myFuncsLoading = false;
        state.myFuncsList = action.payload;
      })
      .addCase(onLoadMyFuncs.rejected, (state) => {
        state.myFuncsLoading = false;
      })
      .addCase(onLoadMyWorkFlows.pending, (state) => {
        state.myWorkFlowsLoading = true;
      })
      .addCase(onLoadMyWorkFlows.fulfilled, (state, action) => {
        state.myWorkFlowsLoading = false;
        state.myWorkFlowsList = action.payload;
      })
      .addCase(onLoadMyWorkFlows.rejected, (state) => {
        state.myWorkFlowsLoading = false;
      });
  },
});

export const {
  setActiveCatalogKey,
  bumpCatalogRevision,
  bumpCollectionsRevision,
  setMyFuncsFilterValue,
  setMyWorkFlowsFilterValue,
} = extensionSlice.actions;
export default extensionSlice.reducer;

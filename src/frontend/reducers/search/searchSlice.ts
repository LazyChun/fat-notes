/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:37:24
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:37:24
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface SearchState {
  refreshing: boolean;
  refreshed: boolean;
}

const initialState: SearchState = {
  refreshing: false,
  refreshed: false,
};

export const onRefreshQueries = createAsyncThunk(
  "search/onRefreshQueries",
  async () => {
    const resp = await $.post<{ refreshed?: boolean }>(
      "app/search/refreshQueries",
    );
    if (!resp.isOk) {
      console.error(resp.message);
      return false;
    }
    return !!resp.data?.refreshed;
  },
);

const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(onRefreshQueries.pending, (state) => {
        state.refreshing = true;
      })
      .addCase(onRefreshQueries.fulfilled, (state, action) => {
        state.refreshing = false;
        state.refreshed = !!action.payload;
      })
      .addCase(onRefreshQueries.rejected, (state) => {
        state.refreshing = false;
      });
  },
});

export default searchSlice.reducer;

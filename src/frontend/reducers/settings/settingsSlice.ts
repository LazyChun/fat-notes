/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:26:23
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:26:23
 */
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

export const settingsSlice = createSlice({
  name: "settings",
  initialState: {
    locale: "zh_CN",
  },
  reducers: {
    // 设置语言
    changeLanguage: (state, action) => {
      state.locale = action.payload;
    },
  },
});

export const {} = settingsSlice.actions;
export default settingsSlice.reducer;

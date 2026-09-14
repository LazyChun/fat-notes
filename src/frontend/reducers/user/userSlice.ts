/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:25:57
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:25:57
 */
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type UserTabType =
  | "profile"
  | "groups"
  | "groupApplications"
  | "groupInvitations";

export interface UserState {
  activeTab: UserTabType;
}

const initialState: UserState = {
  activeTab: "profile",
};

export const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setActiveTab: (state, action: PayloadAction<UserTabType>) => {
      state.activeTab = action.payload;
    },
  },
});

export const { setActiveTab } = userSlice.actions;

export default userSlice.reducer;

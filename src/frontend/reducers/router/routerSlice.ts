/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:36:54
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:36:54
 */
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { onActiveMenu } from "../frame/frameSlice";
import { onOpenBoard } from "../frame/workSlice";

export interface RoutePayload {
  targetType: "menu" | "board";
  targetId: string;
  params?: Record<string, any>;
}

export interface RouterState {
  routeParams: {
    [targetId: string]: Record<string, any>;
  };
}

const initialState: RouterState = {
  routeParams: {},
};

export const onNavigate = createAsyncThunk(
  "router/onNavigate",
  async (payload: RoutePayload, thunkAPI) => {
    const { targetType, targetId, params } = payload;

    if (params) {
      thunkAPI.dispatch(
        routerSlice.actions.setRouteParams({ targetId, params }),
      );
    }

    if (targetType === "menu") {
      thunkAPI.dispatch(onActiveMenu(targetId));
    } else if (targetType === "board") {
      thunkAPI.dispatch(onOpenBoard(targetId));
    }
  },
);

export const routerSlice = createSlice({
  name: "router",
  initialState,
  reducers: {
    setRouteParams: (
      state,
      action: PayloadAction<{ targetId: string; params: Record<string, any> }>,
    ) => {
      const { targetId, params } = action.payload;
      state.routeParams[targetId] = params;
    },
    clearRouteParams: (state, action: PayloadAction<string>) => {
      delete state.routeParams[action.payload];
    },
  },
});

export const { setRouteParams, clearRouteParams } = routerSlice.actions;

export default routerSlice.reducer;

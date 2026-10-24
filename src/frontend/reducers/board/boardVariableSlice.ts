import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface BoardVariableState {
  // boardId -> 变量名 -> 卡片上的当前值（多选仍是内部格式）
  values: Record<string, Record<string, string>>;
}

const initialState: BoardVariableState = {
  values: {},
};

const boardVariableSlice = createSlice({
  name: "boardVariable",
  initialState,
  reducers: {
    setBoardVariables: (
      state,
      action: PayloadAction<{
        boardId: string;
        values: Record<string, string>;
      }>,
    ) => {
      const { boardId, values } = action.payload;
      if (!boardId) {
        return;
      }
      state.values[boardId] = {
        ...(state.values[boardId] || {}),
        ...values,
      };
    },
  },
});

export const { setBoardVariables } = boardVariableSlice.actions;

export default boardVariableSlice.reducer;

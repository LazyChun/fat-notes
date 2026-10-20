import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface AboutState {
  showModal: boolean;
}

const aboutSlice = createSlice({
  name: "about",
  initialState: { showModal: false } as AboutState,
  reducers: {
    onShowAbout: (state, action: PayloadAction<boolean>) => {
      state.showModal = !!action.payload;
    },
  },
});

export const { onShowAbout } = aboutSlice.actions;
export default aboutSlice.reducer;

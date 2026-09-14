/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:29:13
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:29:13
 */
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface FlowState {
  runResults: Record<string, any>;
  /** 用于触发看板级运行Flow卡片，每次递增触发各Flow组件的handleRun */
  boardRunKey: number;
  /** 定时调度产生的 flow 节点事件，由 WebSocket 推送 */
  scheduledFlowEvent: any | null;
  /** 当前正在运行的前端 flow 组件数量，归零时表示全部执行完毕 */
  boardFlowRunningCount: number;
}

const initialState: FlowState = {
  runResults: {},
  boardRunKey: 0,
  scheduledFlowEvent: null,
  boardFlowRunningCount: 0,
};

export const flowSlice = createSlice({
  name: "flow",
  initialState,
  reducers: {
    onUpdateRunResult: (
      state,
      action: PayloadAction<{ nodeId: string; result: any }>,
    ) => {
      const { nodeId, result } = action.payload;
      state.runResults[nodeId] = result;
    },
    onClearRunResults: (state) => {
      state.runResults = {};
    },
    onBoardRun: (state) => {
      state.runResults = {};
      state.boardRunKey += 1;
    },
    onScheduledFlowEvent: (state, action: PayloadAction<any>) => {
      state.scheduledFlowEvent = action.payload;
    },
    onIncrementBoardFlowRunning: (state) => {
      state.boardFlowRunningCount += 1;
    },
    onDecrementBoardFlowRunning: (state) => {
      if (state.boardFlowRunningCount > 0) {
        state.boardFlowRunningCount -= 1;
      }
    },
  },
});

export const {
  onUpdateRunResult,
  onClearRunResults,
  onBoardRun,
  onScheduledFlowEvent,
  onIncrementBoardFlowRunning,
  onDecrementBoardFlowRunning,
} = flowSlice.actions;

export default flowSlice.reducer;

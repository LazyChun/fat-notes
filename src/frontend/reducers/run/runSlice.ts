/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:37:03
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:37:03
 */
import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";

// Run record interface
export interface RunRecord {
  id: string;
  board_id: string;
  board_name: string;
  status: "running" | "completed" | "failed";
  started_at: number;
  finished_at?: number;
  widgets_json: string[];
  error_msg?: string;
  run_type?: "manual" | "scheduled";
  execution_count?: number;
  schedule_rule_id?: string;
  schedule_rule_name?: string;
}

// Schedule rule interface
export interface ScheduleRule {
  id: string;
  board_id: string;
  board_name: string;
  name: string;
  cron_expr: string;
  enabled: boolean;
  execution_count: number;
  created_at: number;
  updated_at: number;
}

// Flow widget info
export interface FlowWidgetInfo {
  id: string;
  name: string;
  type: string;
}

// Run state
interface RunState {
  runningList: RunRecord[];
  completedList: RunRecord[];
  scheduleRules: ScheduleRule[];
  runningTotal: number;
  completedTotal: number;
  loading: boolean;
  boardFlowWidgets: FlowWidgetInfo[];
  boardHasFlow: boolean;
  activeTab: "running" | "completed" | "scheduleRules";
}

// Fetch running list
export const onFetchRunning = createAsyncThunk(
  "run/fetchRunning",
  async (params: { page?: number; page_size?: number } | void) => {
    const page = params && "page" in params ? params.page : 1;
    const pageSize = params && "page_size" in params ? params.page_size : 50;
    const resp = await $.post<{ list: RunRecord[]; total: number }>(
      "app/run/list",
      {
        status: "running",
        page: page || 1,
        page_size: pageSize || 50,
      },
    );
    if (resp.isOk) {
      return resp.data;
    }
    return { list: [], total: 0 };
  },
);

// Fetch completed list
export const onFetchCompleted = createAsyncThunk(
  "run/fetchCompleted",
  async (params: { page?: number; page_size?: number } | void) => {
    const page = params && "page" in params ? params.page : 1;
    const pageSize = params && "page_size" in params ? params.page_size : 50;
    const resp = await $.post<{ list: RunRecord[]; total: number }>(
      "app/run/list",
      {
        status: "completed",
        page: page || 1,
        page_size: pageSize || 50,
      },
    );
    if (resp.isOk) {
      return resp.data;
    }
    return { list: [], total: 0 };
  },
);

// Fetch schedule rules
export const onFetchScheduleRules = createAsyncThunk(
  "run/fetchScheduleRules",
  async () => {
    const resp = await $.post<{ list: ScheduleRule[]; total: number }>(
      "app/run/schedule/list",
    );
    if (resp.isOk) {
      return resp.data.list;
    }
    return [];
  },
);

// Start a run
export const onStartRun = createAsyncThunk(
  "run/startRun",
  async (params: {
    boardId: string;
    boardName?: string;
    widgetIds?: string[];
    runType?: "manual" | "scheduled";
    scheduleRuleId?: string;
    scheduleRuleName?: string;
  }) => {
    const resp = await $.post<RunRecord>("app/run/start", {
      boardId: params.boardId,
      boardName: params.boardName || "",
      widgetIds: params.widgetIds || [],
      runType: params.runType || "manual",
      scheduleRuleId: params.scheduleRuleId,
      scheduleRuleName: params.scheduleRuleName,
    });
    if (resp.isOk) {
      return resp.data;
    }
    return null;
  },
);

// Stop a run
export const onStopRun = createAsyncThunk(
  "run/stopRun",
  async (params: { runId: string }) => {
    const resp = await $.post<{
      id: string;
      status: string;
      finished_at: number;
    }>("app/run/stop", { runId: params.runId });
    if (resp.isOk) {
      return resp.data;
    }
    return null;
  },
);

// Add schedule rule
export const onAddScheduleRule = createAsyncThunk(
  "run/addScheduleRule",
  async (params: {
    boardId: string;
    boardName?: string;
    name: string;
    cronExpr: string;
    enabled?: boolean;
  }) => {
    const resp = await $.post<ScheduleRule>("app/run/schedule/add", {
      boardId: params.boardId,
      boardName: params.boardName || "",
      name: params.name,
      cronExpr: params.cronExpr,
      enabled: params.enabled !== false,
    });
    if (resp.isOk) {
      return resp.data;
    }
    return null;
  },
);

// Update schedule rule
export const onUpdateScheduleRule = createAsyncThunk(
  "run/updateScheduleRule",
  async (params: {
    id: string;
    name?: string;
    cronExpr?: string;
    enabled?: boolean;
  }) => {
    const resp = await $.post<ScheduleRule>("app/run/schedule/update", params);
    if (resp.isOk) {
      return resp.data;
    }
    return null;
  },
);

// Delete schedule rule
export const onDeleteScheduleRule = createAsyncThunk(
  "run/deleteScheduleRule",
  async (params: { id: string }) => {
    const resp = await $.post("app/run/schedule/delete", { id: params.id });
    if (resp.isOk) {
      return params.id;
    }
    return null;
  },
);

// Check board flow widgets
export const onCheckBoardFlowWidgets = createAsyncThunk(
  "run/checkBoardFlowWidgets",
  async (params: { boardId: string }) => {
    const resp = await $.post<{
      hasFlow: boolean;
      flowWidgets: FlowWidgetInfo[];
    }>("app/run/boardFlowWidgets", { boardId: params.boardId });
    if (resp.isOk) {
      return resp.data;
    }
    return { hasFlow: false, flowWidgets: [] };
  },
);

export const runSlice = createSlice<
  RunState,
  SliceCaseReducers<RunState>,
  string,
  SliceSelectors<RunState>
>({
  name: "run",
  initialState: {
    runningList: [],
    completedList: [],
    scheduleRules: [],
    runningTotal: 0,
    completedTotal: 0,
    loading: false,
    boardFlowWidgets: [],
    boardHasFlow: false,
    activeTab: "running",
  },
  reducers: {
    onResetBoardFlow(state) {
      state.boardHasFlow = false;
      state.boardFlowWidgets = [];
    },
    setActiveTab(
      state,
      action: { payload: "running" | "completed" | "scheduleRules" },
    ) {
      state.activeTab = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onFetchRunning.pending, (state) => {
        state.loading = true;
      })
      .addCase(onFetchRunning.fulfilled, (state, action) => {
        state.loading = false;
        state.runningList = action.payload.list;
        state.runningTotal = action.payload.total;
      })
      .addCase(onFetchCompleted.fulfilled, (state, action) => {
        state.completedList = action.payload.list;
        state.completedTotal = action.payload.total;
      })
      .addCase(onFetchScheduleRules.fulfilled, (state, action) => {
        state.scheduleRules = action.payload;
      })
      .addCase(onStartRun.fulfilled, (state, action) => {
        if (action.payload) {
          state.runningList.unshift(action.payload);
          state.runningTotal += 1;
        }
      })
      .addCase(onStopRun.fulfilled, (state, action) => {
        if (action.payload) {
          const idx = state.runningList.findIndex(
            (r) => r.id === action.payload!.id,
          );
          if (idx >= 0) {
            state.runningList.splice(idx, 1);
            state.runningTotal -= 1;
          }
        }
      })
      .addCase(onAddScheduleRule.fulfilled, (state, action) => {
        if (action.payload) {
          state.scheduleRules.unshift(action.payload);
        }
      })
      .addCase(onUpdateScheduleRule.fulfilled, (state, action) => {
        if (action.payload) {
          const idx = state.scheduleRules.findIndex(
            (r) => r.id === action.payload!.id,
          );
          if (idx >= 0) {
            state.scheduleRules[idx] = action.payload;
          }
        }
      })
      .addCase(onDeleteScheduleRule.fulfilled, (state, action) => {
        if (action.payload) {
          state.scheduleRules = state.scheduleRules.filter(
            (r) => r.id !== action.payload,
          );
        }
      })
      .addCase(onCheckBoardFlowWidgets.fulfilled, (state, action) => {
        state.boardHasFlow = action.payload.hasFlow;
        state.boardFlowWidgets = action.payload.flowWidgets;
      });
  },
});

export const { onResetBoardFlow, setActiveTab } = runSlice.actions;
export default runSlice.reducer;

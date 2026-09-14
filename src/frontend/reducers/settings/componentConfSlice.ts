/*
 * @Author: lazychun
 * @Date: 2026-09-14 18:14:05
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 18:14:05
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { requests } from "utils";

export type IconSourceType = "builtin" | "custom";

export interface ValidateRuleItem {
  id: string;
  name: string;
  description?: string | null;
  errorMessage?: string | null;
  validateFn: string;
}

export interface IconItem {
  id: string;
  name: string;
  description?: string | null;
  iconType: IconSourceType;
  icon?: string | null;
}

export interface ComponentConfState {
  validateRules: ValidateRuleItem[];
  icons: IconItem[];
  loadingValidateRules: boolean;
  loadingIcons: boolean;
  didLoadValidateRules: boolean;
  didLoadIcons: boolean;
  error: string | null;
}

const initialState: ComponentConfState = {
  validateRules: [],
  icons: [],
  loadingValidateRules: false,
  loadingIcons: false,
  didLoadValidateRules: false,
  didLoadIcons: false,
  error: null,
};

const ensureOk = <T>(resp: Resp<T>) => {
  if (!resp.isOk) throw new Error(resp.message || "Request failed");
  return resp.data;
};

export const fetchValidateRules = createAsyncThunk<ValidateRuleItem[], void>(
  "componentConf/fetchValidateRules",
  async () => {
    const resp = await requests.get<ValidateRuleItem[]>(
      "/app/componentConf/validateRules/getAll",
    );
    return ensureOk(resp) || [];
  },
);

export const addValidateRule = createAsyncThunk<
  ValidateRuleItem,
  {
    name: string;
    description?: string | null;
    errorMessage?: string | null;
    validateFn: string;
  }
>("componentConf/addValidateRule", async (input) => {
  const resp = await requests.post<ValidateRuleItem>(
    "/app/componentConf/validateRules/add",
    {
      name: input.name,
      description: input.description ?? undefined,
      errorMessage: input.errorMessage ?? undefined,
      validateFn: input.validateFn,
    },
  );
  return ensureOk(resp);
});

export const editValidateRule = createAsyncThunk<
  ValidateRuleItem,
  {
    id: string;
    name: string;
    description?: string | null;
    errorMessage?: string | null;
    validateFn: string;
  }
>("componentConf/editValidateRule", async (input) => {
  const resp = await requests.post<ValidateRuleItem>(
    "/app/componentConf/validateRules/edit",
    {
      id: input.id,
      name: input.name,
      description: input.description ?? undefined,
      errorMessage: input.errorMessage ?? undefined,
      validateFn: input.validateFn,
    },
  );
  return ensureOk(resp);
});

export const deleteValidateRule = createAsyncThunk<string, string>(
  "componentConf/deleteValidateRule",
  async (id: string) => {
    const resp = await requests.post(
      "/app/componentConf/validateRules/delete",
      {
        id,
      },
    );
    ensureOk(resp);
    return id;
  },
);

export const fetchIcons = createAsyncThunk<IconItem[], void>(
  "componentConf/fetchIcons",
  async () => {
    const resp = await requests.get<IconItem[]>(
      "/app/componentConf/icons/getAll",
    );
    return ensureOk(resp) || [];
  },
);

export const addIcon = createAsyncThunk<
  IconItem,
  {
    name: string;
    description?: string | null;
    iconType: IconSourceType;
    icon?: string | null;
  }
>("componentConf/addIcon", async (input) => {
  const resp = await requests.post<IconItem>("/app/componentConf/icons/add", {
    name: input.name,
    description: input.description ?? undefined,
    iconType: input.iconType,
    icon: input.icon ?? undefined,
  });
  return ensureOk(resp);
});

export const editIcon = createAsyncThunk<
  IconItem,
  {
    id: string;
    name: string;
    description?: string | null;
    iconType: IconSourceType;
    icon?: string | null;
  }
>("componentConf/editIcon", async (input) => {
  const resp = await requests.post<IconItem>("/app/componentConf/icons/edit", {
    id: input.id,
    name: input.name,
    description: input.description ?? undefined,
    iconType: input.iconType,
    icon: input.icon ?? undefined,
  });
  return ensureOk(resp);
});

export const deleteIcon = createAsyncThunk<string, string>(
  "componentConf/deleteIcon",
  async (id: string) => {
    const resp = await requests.post("/app/componentConf/icons/delete", { id });
    ensureOk(resp);
    return id;
  },
);

export const componentConfSlice = createSlice({
  name: "componentConf",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchValidateRules.pending, (state) => {
        state.loadingValidateRules = true;
        state.error = null;
      })
      .addCase(fetchValidateRules.fulfilled, (state, action) => {
        state.loadingValidateRules = false;
        state.didLoadValidateRules = true;
        state.validateRules = action.payload || [];
      })
      .addCase(fetchValidateRules.rejected, (state, action) => {
        state.loadingValidateRules = false;
        state.error = action.error.message || "fetchValidateRules failed";
      })
      .addCase(addValidateRule.fulfilled, (state, action) => {
        state.validateRules = [...state.validateRules, action.payload];
      })
      .addCase(editValidateRule.fulfilled, (state, action) => {
        state.validateRules = state.validateRules.map((it) =>
          it.id === action.payload.id ? action.payload : it,
        );
      })
      .addCase(deleteValidateRule.fulfilled, (state, action) => {
        state.validateRules = state.validateRules.filter(
          (it) => it.id !== action.payload,
        );
      })
      .addCase(fetchIcons.pending, (state) => {
        state.loadingIcons = true;
        state.error = null;
      })
      .addCase(fetchIcons.fulfilled, (state, action) => {
        state.loadingIcons = false;
        state.didLoadIcons = true;
        state.icons = action.payload || [];
      })
      .addCase(fetchIcons.rejected, (state, action) => {
        state.loadingIcons = false;
        state.error = action.error.message || "fetchIcons failed";
      })
      .addCase(addIcon.fulfilled, (state, action) => {
        state.icons = [...state.icons, action.payload];
      })
      .addCase(editIcon.fulfilled, (state, action) => {
        state.icons = state.icons.map((it) =>
          it.id === action.payload.id ? action.payload : it,
        );
      })
      .addCase(deleteIcon.fulfilled, (state, action) => {
        state.icons = state.icons.filter((it) => it.id !== action.payload);
      });
  },
});

export default componentConfSlice.reducer;

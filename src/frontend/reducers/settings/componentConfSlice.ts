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

export interface AddBarLayoutItem {
  id: string;
  name: string;
  description?: string | null;
  applied: boolean;
  categoryOrder: string[];
  hiddenCategories: string[];
  componentOrder: string[];
  hiddenComponents: string[];
  functionOrder: string[];
  hiddenFunctions: string[];
}

export type AddBarLayoutInput = Omit<AddBarLayoutItem, "id" | "applied">;

export interface ComponentConfState {
  validateRules: ValidateRuleItem[];
  icons: IconItem[];
  addBarLayouts: AddBarLayoutItem[];
  loadingValidateRules: boolean;
  loadingIcons: boolean;
  loadingAddBarLayouts: boolean;
  didLoadValidateRules: boolean;
  didLoadIcons: boolean;
  didLoadAddBarLayouts: boolean;
  error: string | null;
}

const initialState: ComponentConfState = {
  validateRules: [],
  icons: [],
  addBarLayouts: [],
  loadingValidateRules: false,
  loadingIcons: false,
  loadingAddBarLayouts: false,
  didLoadValidateRules: false,
  didLoadIcons: false,
  didLoadAddBarLayouts: false,
  error: null,
};

// 把接口里的 id 列表收成字符串数组 - By AICode
const toStringList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  value.forEach((item) => {
    const text = String(item || "").trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    result.push(text);
  });
  return result;
};

// 保证同一时刻最多一条配置处于应用中 - By AICode
const normalizeLayouts = (items: AddBarLayoutItem[]): AddBarLayoutItem[] => {
  let appliedUsed = false;
  return (items || []).map((item) => {
    const applied = !!item?.applied && !appliedUsed;
    if (applied) appliedUsed = true;
    return {
      id: String(item?.id || ""),
      name: String(item?.name || ""),
      description: item?.description ?? null,
      applied,
      categoryOrder: toStringList(item?.categoryOrder),
      hiddenCategories: toStringList(item?.hiddenCategories),
      componentOrder: toStringList(item?.componentOrder),
      hiddenComponents: toStringList(item?.hiddenComponents),
      functionOrder: toStringList(item?.functionOrder),
      hiddenFunctions: toStringList(item?.hiddenFunctions),
    };
  });
};

// 当前正在应用的添加栏配置 - By AICode
export const selectAppliedAddBarLayout = (state: {
  componentConf: ComponentConfState;
}): AddBarLayoutItem | null =>
  state.componentConf.addBarLayouts.find((item) => item.applied) || null;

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

// 读取全部添加栏配置项 - By AICode
export const fetchAddBarLayouts = createAsyncThunk<AddBarLayoutItem[], void>(
  "componentConf/fetchAddBarLayouts",
  async () => {
    const resp = await requests.get<AddBarLayoutItem[]>(
      "/app/componentConf/addBarLayouts/getAll",
    );
    return normalizeLayouts(ensureOk(resp) || []);
  },
);

// 新增一条未应用的添加栏配置 - By AICode
export const addAddBarLayout = createAsyncThunk<
  AddBarLayoutItem,
  AddBarLayoutInput
>("componentConf/addAddBarLayout", async (input) => {
  const resp = await requests.post<AddBarLayoutItem>(
    "/app/componentConf/addBarLayouts/add",
    input,
  );
  return normalizeLayouts([ensureOk(resp)])[0];
});

// 编辑配置内容，不改变是否应用 - By AICode
export const editAddBarLayout = createAsyncThunk<
  AddBarLayoutItem,
  AddBarLayoutInput & { id: string }
>("componentConf/editAddBarLayout", async (input) => {
  const resp = await requests.post<AddBarLayoutItem>(
    "/app/componentConf/addBarLayouts/edit",
    input,
  );
  return normalizeLayouts([ensureOk(resp)])[0];
});

// 删除添加栏配置 - By AICode
export const deleteAddBarLayout = createAsyncThunk<string, string>(
  "componentConf/deleteAddBarLayout",
  async (id: string) => {
    const resp = await requests.post("/app/componentConf/addBarLayouts/delete", {
      id,
    });
    ensureOk(resp);
    return id;
  },
);

// 应用一条配置，并取消其他配置的应用 - By AICode
export const applyAddBarLayout = createAsyncThunk<AddBarLayoutItem[], string>(
  "componentConf/applyAddBarLayout",
  async (id: string) => {
    const resp = await requests.post<AddBarLayoutItem[]>(
      "/app/componentConf/addBarLayouts/apply",
      { id },
    );
    return normalizeLayouts(ensureOk(resp) || []);
  },
);

// 取消应用，添加栏回到默认展示 - By AICode
export const unapplyAddBarLayout = createAsyncThunk<AddBarLayoutItem[], string>(
  "componentConf/unapplyAddBarLayout",
  async (id: string) => {
    const resp = await requests.post<AddBarLayoutItem[]>(
      "/app/componentConf/addBarLayouts/unapply",
      { id },
    );
    return normalizeLayouts(ensureOk(resp) || []);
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
      })
      .addCase(fetchAddBarLayouts.pending, (state) => {
        state.loadingAddBarLayouts = true;
        state.error = null;
      })
      .addCase(fetchAddBarLayouts.fulfilled, (state, action) => {
        state.loadingAddBarLayouts = false;
        state.didLoadAddBarLayouts = true;
        state.addBarLayouts = action.payload || [];
      })
      .addCase(fetchAddBarLayouts.rejected, (state, action) => {
        state.loadingAddBarLayouts = false;
        state.error = action.error.message || "fetchAddBarLayouts failed";
      })
      .addCase(addAddBarLayout.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.addBarLayouts = [...state.addBarLayouts, action.payload];
      })
      .addCase(editAddBarLayout.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.addBarLayouts = state.addBarLayouts.map((item) =>
          item.id === action.payload.id ? action.payload : item,
        );
      })
      .addCase(deleteAddBarLayout.fulfilled, (state, action) => {
        state.addBarLayouts = state.addBarLayouts.filter(
          (item) => item.id !== action.payload,
        );
      })
      .addCase(applyAddBarLayout.fulfilled, (state, action) => {
        state.addBarLayouts = action.payload || [];
      })
      .addCase(unapplyAddBarLayout.fulfilled, (state, action) => {
        state.addBarLayouts = action.payload || [];
      });
  },
});

export default componentConfSlice.reducer;

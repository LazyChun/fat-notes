/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:45:36
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:45:36
 */
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { requests } from "utils";

export type SettingsCatalogKey =
  | "systemData"
  | "systemData.variables"
  | "systemData.tags"
  | "systemData.members"
  | "systemData.i18nTexts"
  | "components"
  | "components.validateRules"
  | "components.icons"
  | string;

export interface SystemVarItem {
  id: string;
  name: string;
  value: string;
  description?: string | null;
}

export interface SystemTagItem {
  id: string;
  name: string;
  color?: string | null;
}

export interface SystemMemberItem {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  tagIds?: string[] | null;
}

export interface SystemI18nTextValue {
  zh_CN: string;
  en_US: string;
}

export interface SystemI18nTextItem {
  id: string;
  prefix: string;
  text: SystemI18nTextValue;
  tags?: string[] | null;
  createdAt: number;
  updatedAt: number;
}

export interface SystemDataConf {
  variables: SystemVarItem[];
  tags: SystemTagItem[];
  members?: SystemMemberItem[];
  i18nTexts?: SystemI18nTextItem[];
}

export interface SystemDataState {
  activeCatalogKey: SettingsCatalogKey;
  expandedKeys: string[];
  variables: SystemVarItem[];
  tags: SystemTagItem[];
  members: SystemMemberItem[];
  i18nTexts: SystemI18nTextItem[];
  loading: boolean;
  didLoad: boolean;
  error: string | null;
}

const initialState: SystemDataState = {
  activeCatalogKey: "systemData.variables",
  expandedKeys: ["basic", "systemData", "components"],
  variables: [],
  tags: [],
  members: [],
  i18nTexts: [],
  loading: false,
  didLoad: false,
  error: null,
};

const ensureOk = <T>(resp: Resp<T>) => {
  if (!resp.isOk) throw new Error(resp.message || "Request failed");
  return resp.data;
};

export const fetchSystemDataConf = createAsyncThunk<SystemDataConf, void>(
  "systemData/fetchConf",
  async () => {
    const resp = await requests.get<SystemDataConf>("/app/systemData/getConf");
    return (
      ensureOk(resp) || {
        variables: [],
        tags: [],
        members: [],
        i18nTexts: [],
      }
    );
  },
);

export const addSystemVar = createAsyncThunk<
  SystemVarItem,
  { name: string; value: string; description?: string | null }
>("systemData/addVar", async (input) => {
  const resp = await requests.post<SystemVarItem>("/app/systemData/addVar", {
    name: input.name,
    value: input.value,
    description: input.description ?? undefined,
  });
  return ensureOk(resp);
});

export const editSystemVar = createAsyncThunk<
  SystemVarItem,
  { id: string; name: string; value: string; description?: string | null }
>("systemData/editVar", async (input) => {
  const resp = await requests.post<SystemVarItem>("/app/systemData/editVar", {
    id: input.id,
    name: input.name,
    value: input.value,
    description: input.description ?? undefined,
  });
  return ensureOk(resp);
});

export const deleteSystemVar = createAsyncThunk<string, string>(
  "systemData/deleteVar",
  async (id: string) => {
    const resp = await requests.post("/app/systemData/deleteVar", { id });
    ensureOk(resp);
    return id;
  },
);

export const addSystemTag = createAsyncThunk<
  SystemTagItem,
  { name: string; color?: string }
>("systemData/addTag", async (input) => {
  const resp = await requests.post<SystemTagItem>("/app/systemData/addTag", {
    name: input.name,
    color: input.color ?? undefined,
  });
  return ensureOk(resp);
});

export const editSystemTag = createAsyncThunk<
  SystemTagItem,
  { id: string; name: string; color?: string }
>("systemData/editTag", async (input) => {
  const resp = await requests.post<SystemTagItem>("/app/systemData/editTag", {
    id: input.id,
    name: input.name,
    color: input.color ?? undefined,
  });
  return ensureOk(resp);
});

export const deleteSystemTag = createAsyncThunk<string, string>(
  "systemData/deleteTag",
  async (id: string) => {
    const resp = await requests.post("/app/systemData/deleteTag", { id });
    ensureOk(resp);
    return id;
  },
);

export const addSystemMember = createAsyncThunk<
  SystemMemberItem,
  {
    name: string;
    phone?: string | null;
    email?: string | null;
    tagIds?: string[];
  }
>("systemData/addMember", async (input) => {
  const resp = await requests.post<SystemMemberItem>(
    "/app/systemData/addMember",
    {
      name: input.name,
      phone: input.phone ?? undefined,
      email: input.email ?? undefined,
      tagIds: input.tagIds ?? undefined,
    },
  );
  return ensureOk(resp);
});

export const editSystemMember = createAsyncThunk<
  SystemMemberItem,
  {
    id: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    tagIds?: string[];
  }
>("systemData/editMember", async (input) => {
  const resp = await requests.post<SystemMemberItem>(
    "/app/systemData/editMember",
    {
      id: input.id,
      name: input.name,
      phone: input.phone ?? undefined,
      email: input.email ?? undefined,
      tagIds: input.tagIds ?? undefined,
    },
  );
  return ensureOk(resp);
});

export const deleteSystemMember = createAsyncThunk<string, string>(
  "systemData/deleteMember",
  async (id: string) => {
    const resp = await requests.post("/app/systemData/deleteMember", { id });
    ensureOk(resp);
    return id;
  },
);

export const addSystemI18nText = createAsyncThunk<
  SystemI18nTextItem,
  {
    prefix: string;
    text: SystemI18nTextValue;
    tags?: string[];
  }
>("systemData/addI18nText", async (input) => {
  const resp = await requests.post<SystemI18nTextItem>(
    "/app/systemData/addI18nText",
    {
      prefix: input.prefix,
      text: input.text,
      tags: input.tags ?? [],
    },
  );
  return ensureOk(resp);
});

export const editSystemI18nText = createAsyncThunk<
  SystemI18nTextItem,
  {
    id: string;
    prefix: string;
    text: SystemI18nTextValue;
    tags?: string[];
  }
>("systemData/editI18nText", async (input) => {
  const resp = await requests.post<SystemI18nTextItem>(
    "/app/systemData/editI18nText",
    {
      id: input.id,
      prefix: input.prefix,
      text: input.text,
      tags: input.tags ?? [],
    },
  );
  return ensureOk(resp);
});

export const deleteSystemI18nText = createAsyncThunk<string, string>(
  "systemData/deleteI18nText",
  async (id: string) => {
    const resp = await requests.post("/app/systemData/deleteI18nText", { id });
    ensureOk(resp);
    return id;
  },
);

export const systemDataSlice = createSlice({
  name: "systemData",
  initialState,
  reducers: {
    setActiveCatalogKey: (state, action: PayloadAction<SettingsCatalogKey>) => {
      state.activeCatalogKey = action.payload;
    },
    setExpandedKeys: (state, action: PayloadAction<string[]>) => {
      state.expandedKeys = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSystemDataConf.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSystemDataConf.fulfilled, (state, action) => {
        state.loading = false;
        state.didLoad = true;
        state.variables = action.payload.variables || [];
        state.tags = action.payload.tags || [];
        state.members = action.payload.members || [];
        state.i18nTexts = action.payload.i18nTexts || [];
      })
      .addCase(fetchSystemDataConf.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Request failed";
      })
      .addCase(addSystemVar.fulfilled, (state, action) => {
        state.variables = [action.payload, ...state.variables];
      })
      .addCase(editSystemVar.fulfilled, (state, action) => {
        state.variables = state.variables.map((v) =>
          v.id === action.payload.id ? action.payload : v,
        );
      })
      .addCase(deleteSystemVar.fulfilled, (state, action) => {
        state.variables = state.variables.filter(
          (v) => v.id !== action.payload,
        );
      })
      .addCase(addSystemTag.fulfilled, (state, action) => {
        state.tags = [action.payload, ...state.tags];
      })
      .addCase(editSystemTag.fulfilled, (state, action) => {
        state.tags = state.tags.map((t) =>
          t.id === action.payload.id ? action.payload : t,
        );
      })
      .addCase(deleteSystemTag.fulfilled, (state, action) => {
        const tagId = action.payload;
        state.tags = state.tags.filter((t) => t.id !== tagId);
        state.members = state.members.map((m) => ({
          ...m,
          tagIds: (m.tagIds || []).filter((id) => id !== tagId),
        }));
      });

    builder
      .addCase(addSystemMember.fulfilled, (state, action) => {
        state.members = [action.payload, ...state.members];
      })
      .addCase(editSystemMember.fulfilled, (state, action) => {
        state.members = state.members.map((m) =>
          m.id === action.payload.id ? action.payload : m,
        );
      })
      .addCase(deleteSystemMember.fulfilled, (state, action) => {
        state.members = state.members.filter((m) => m.id !== action.payload);
      })
      .addCase(addSystemI18nText.fulfilled, (state, action) => {
        state.i18nTexts = [action.payload, ...state.i18nTexts];
      })
      .addCase(editSystemI18nText.fulfilled, (state, action) => {
        state.i18nTexts = state.i18nTexts.map((item) =>
          item.id === action.payload.id ? action.payload : item,
        );
      })
      .addCase(deleteSystemI18nText.fulfilled, (state, action) => {
        state.i18nTexts = state.i18nTexts.filter(
          (item) => item.id !== action.payload,
        );
      });
  },
});

export const { setActiveCatalogKey, setExpandedKeys } = systemDataSlice.actions;

export default systemDataSlice.reducer;

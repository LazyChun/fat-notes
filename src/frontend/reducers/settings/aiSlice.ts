/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:45:59
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:45:59
 */
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { requests } from "utils";
export const DEFAULT_WINDOWS_OCR_ID = "windows_ocr";
export const DEFAULT_EDGE_PROMPT_MODEL_ID = "edge_prompt_phi4_mini";

export type AiTabType =
  | "model"
  | "tts"
  | "asr"
  | "ocr"
  | "kb"
  | "memory"
  | "mcp"
  | "skill"
  | "agentStrategy";

export interface OcrItem {
  id: string;
  name: string;
  langs?: string[];
  enabled?: boolean;
  isDefault?: boolean;
  requiredPythonPackages?: string[];
  installCommand?: string;
}

export type ApiType = "Chat" | "DoubaoResponse" | string;

export interface ModelItem {
  id: string;
  name: string;
  apiKey: string;
  url: string;
  model?: string;
  supportImages?: boolean;
  isDefault?: boolean;
  customParams?: Record<string, unknown>;
  apiType?: ApiType;
}

export type KnowledgeBaseItem = AI.KnowledgeBase;
export type MemoryItem = AI.Memory;
export type TtsItem = AI.TTS;
export interface AsrItem {
  id: string;
  name: string;
  url?: string;
  method?: string;
  headers?: Record<string, unknown>;
  body?: Record<string, unknown>;
  queryUrl?: string;
  queryHeaders?: Record<string, unknown>;
  queryBody?: Record<string, unknown>;
  isDefault?: boolean;
}
export type McpToolItem = AI.McpTool;
export type SkillItem = AI.Skill;
export type AgentStrategyItem = AI.AgentStrategy;

export interface AiConf {
  ocrs: OcrItem[];
  models: ModelItem[];
  knowledgeBases: KnowledgeBaseItem[];
  memories: MemoryItem[];
  tts: TtsItem[];
  asrs: AsrItem[];
  mcpTools: McpToolItem[];
  skills: SkillItem[];
  agentStrategies: AgentStrategyItem[];
}

export interface AiState {
  activeTab: AiTabType;
  ocrs: OcrItem[];
  models: ModelItem[];
  knowledgeBases: KnowledgeBaseItem[];
  memories: MemoryItem[];
  tts: TtsItem[];
  asrs: AsrItem[];
  mcpTools: McpToolItem[];
  skills: SkillItem[];
  agentStrategies: AgentStrategyItem[];
  loading: boolean;
  error: string | null;
}

const initialState: AiState = {
  activeTab: "model",
  ocrs: [],
  models: [],
  knowledgeBases: [],
  memories: [],
  tts: [],
  asrs: [],
  mcpTools: [],
  skills: [],
  agentStrategies: [],
  loading: false,
  error: null,
};

const ensureOk = <T>(resp: Resp<T>) => {
  if (!resp.isOk) {
    throw new Error(resp.message || "Request failed");
  }
  return resp.data;
};

export const fetchAiConf = createAsyncThunk<AiConf, void>(
  "ai/fetchConf",
  async () => {
    type AiCoreConf = Omit<AiConf, "tts" | "asrs"> & {
      tts?: TtsItem[];
      asrs?: AsrItem[];
    };

    const [aiResp, ttsResp, asrResp] = await Promise.all([
      requests.get<AiCoreConf>("/app/ai/getConf"),
      requests.get<TtsItem[]>("/app/tts/getTts"),
      requests.get<AsrItem[]>("/app/asr/getAsr"),
    ]);

    const core = ensureOk(aiResp) || {
      ocrs: [],
      models: [],
      knowledgeBases: [],
      memories: [],
      mcpTools: [],
      skills: [],
      agentStrategies: [],
    };
    const tts = ensureOk(ttsResp) || [];
    const asrs = ensureOk(asrResp) || [];

    return {
      ...core,
      tts,
      asrs,
    };
  },
);

export const addMcpTool = createAsyncThunk<McpToolItem, McpToolItem>(
  "ai/addMcpTool",
  async (tool: McpToolItem) => {
    const resp = await requests.post<McpToolItem>("/app/mcp/addTool", tool);
    return ensureOk(resp);
  },
);

export const editMcpTool = createAsyncThunk<McpToolItem, McpToolItem>(
  "ai/editMcpTool",
  async (tool: McpToolItem) => {
    const resp = await requests.post<McpToolItem>("/app/mcp/editTool", tool);
    return ensureOk(resp);
  },
);

export const deleteMcpTool = createAsyncThunk<string, string>(
  "ai/deleteMcpTool",
  async (id: string) => {
    const resp = await requests.post("/app/mcp/deleteTool", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderMcpTools = createAsyncThunk<string[], string[]>(
  "ai/reorderMcpTools",
  async (ids: string[]) => {
    const resp = await requests.post("/app/mcp/reorderTools", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const setDefaultOcr = createAsyncThunk<string, string>(
  "ai/setDefaultOcr",
  async (id: string) => {
    const resp = await requests.post("/app/ai/setDefaultOcr", { id });
    ensureOk(resp);
    return id;
  },
);

export const setDefaultModel = createAsyncThunk<string, string>(
  "ai/setDefaultModel",
  async (id: string) => {
    const resp = await requests.post("/app/ai/setDefaultModel", { id });
    ensureOk(resp);
    return id;
  },
);

export const setDefaultTts = createAsyncThunk<string, string>(
  "ai/setDefaultTts",
  async (id: string) => {
    const resp = await requests.post("/app/tts/setDefaultTts", { id });
    ensureOk(resp);
    return id;
  },
);

export const setDefaultAsr = createAsyncThunk<string, string>(
  "ai/setDefaultAsr",
  async (id: string) => {
    const resp = await requests.post("/app/asr/setDefaultAsr", { id });
    ensureOk(resp);
    return id;
  },
);

export const addOcr = createAsyncThunk<OcrItem, OcrItem>(
  "ai/addOcr",
  async (ocr: OcrItem) => {
    const resp = await requests.post<OcrItem>("/app/ai/addOcr", ocr);
    return ensureOk(resp);
  },
);

export const editOcr = createAsyncThunk<OcrItem, OcrItem>(
  "ai/editOcr",
  async (ocr: OcrItem) => {
    const resp = await requests.post<OcrItem>("/app/ai/editOcr", ocr);
    return ensureOk(resp);
  },
);

export const deleteOcr = createAsyncThunk<string, string>(
  "ai/deleteOcr",
  async (id: string, thunkAPI) => {
    const state = thunkAPI.getState() as { ai: AiState };
    const item = state.ai.ocrs.find((o) => o.id === id);
    const isDefault = item?.isDefault;

    const resp = await requests.post("/app/ai/deleteOcr", { id });
    ensureOk(resp);

    if (isDefault) {
      thunkAPI.dispatch(setDefaultOcr(DEFAULT_WINDOWS_OCR_ID));
    }
    return id;
  },
);

export const reorderOcrs = createAsyncThunk<string[], string[]>(
  "ai/reorderOcrs",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderOcrs", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addModel = createAsyncThunk<ModelItem, ModelItem>(
  "ai/addModel",
  async (model: ModelItem) => {
    const resp = await requests.post<ModelItem>("/app/ai/addModel", model);
    return ensureOk(resp);
  },
);

export const editModel = createAsyncThunk<ModelItem, ModelItem>(
  "ai/editModel",
  async (model: ModelItem) => {
    const resp = await requests.post<ModelItem>("/app/ai/editModel", model);
    return ensureOk(resp);
  },
);

export const deleteModel = createAsyncThunk<string, string>(
  "ai/deleteModel",
  async (id: string, thunkAPI) => {
    const state = thunkAPI.getState() as { ai: AiState };
    const item = state.ai.models.find((m) => m.id === id);
    const isDefault = item?.isDefault;

    const resp = await requests.post("/app/ai/deleteModel", { id });
    ensureOk(resp);

    if (isDefault) {
      thunkAPI.dispatch(setDefaultModel(DEFAULT_EDGE_PROMPT_MODEL_ID));
    }
    return id;
  },
);

export const reorderModels = createAsyncThunk<string[], string[]>(
  "ai/reorderModels",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderModels", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addKnowledgeBase = createAsyncThunk<
  KnowledgeBaseItem,
  KnowledgeBaseItem
>("ai/addKnowledgeBase", async (kb: KnowledgeBaseItem) => {
  const resp = await requests.post<KnowledgeBaseItem>(
    "/app/ai/addKnowledgeBase",
    kb,
  );
  return ensureOk(resp);
});

export const editKnowledgeBase = createAsyncThunk<
  KnowledgeBaseItem,
  KnowledgeBaseItem
>("ai/editKnowledgeBase", async (kb: KnowledgeBaseItem) => {
  const resp = await requests.post<KnowledgeBaseItem>(
    "/app/ai/editKnowledgeBase",
    kb,
  );
  return ensureOk(resp);
});

export const deleteKnowledgeBase = createAsyncThunk<string, string>(
  "ai/deleteKnowledgeBase",
  async (id: string) => {
    const resp = await requests.post("/app/ai/deleteKnowledgeBase", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderKnowledgeBases = createAsyncThunk<string[], string[]>(
  "ai/reorderKnowledgeBases",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderKnowledgeBases", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addMemory = createAsyncThunk<MemoryItem, MemoryItem>(
  "ai/addMemory",
  async (memory: MemoryItem) => {
    const resp = await requests.post<MemoryItem>("/app/ai/addMemory", memory);
    return ensureOk(resp);
  },
);

export const editMemory = createAsyncThunk<MemoryItem, MemoryItem>(
  "ai/editMemory",
  async (memory: MemoryItem) => {
    const resp = await requests.post<MemoryItem>("/app/ai/editMemory", memory);
    return ensureOk(resp);
  },
);

export const deleteMemory = createAsyncThunk<string, string>(
  "ai/deleteMemory",
  async (id: string) => {
    const resp = await requests.post("/app/ai/deleteMemory", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderMemories = createAsyncThunk<string[], string[]>(
  "ai/reorderMemories",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderMemories", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addTts = createAsyncThunk<TtsItem, TtsItem>(
  "ai/addTts",
  async (tts: TtsItem) => {
    const resp = await requests.post<TtsItem>("/app/tts/addTts", tts);
    return ensureOk(resp);
  },
);

export const editTts = createAsyncThunk<TtsItem, TtsItem>(
  "ai/editTts",
  async (tts: TtsItem) => {
    const resp = await requests.post<TtsItem>("/app/tts/editTts", tts);
    return ensureOk(resp);
  },
);

export const deleteTts = createAsyncThunk<string, string>(
  "ai/deleteTts",
  async (id: string) => {
    const resp = await requests.post("/app/tts/deleteTts", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderTts = createAsyncThunk<string[], string[]>(
  "ai/reorderTts",
  async (ids: string[]) => {
    const resp = await requests.post("/app/tts/reorderTts", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addAsr = createAsyncThunk<AsrItem, AsrItem>(
  "ai/addAsr",
  async (asr: AsrItem) => {
    const resp = await requests.post<AsrItem>("/app/asr/addAsr", asr);
    return ensureOk(resp);
  },
);

export const editAsr = createAsyncThunk<AsrItem, AsrItem>(
  "ai/editAsr",
  async (asr: AsrItem) => {
    const resp = await requests.post<AsrItem>("/app/asr/editAsr", asr);
    return ensureOk(resp);
  },
);

export const deleteAsr = createAsyncThunk<string, string>(
  "ai/deleteAsr",
  async (id: string) => {
    const resp = await requests.post("/app/asr/deleteAsr", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderAsrs = createAsyncThunk<string[], string[]>(
  "ai/reorderAsrs",
  async (ids: string[]) => {
    const resp = await requests.post("/app/asr/reorderAsrs", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addSkill = createAsyncThunk<SkillItem, SkillItem>(
  "ai/addSkill",
  async (skill: SkillItem) => {
    const resp = await requests.post<SkillItem>("/app/ai/addSkill", skill);
    return ensureOk(resp);
  },
);

export const editSkill = createAsyncThunk<SkillItem, SkillItem>(
  "ai/editSkill",
  async (skill: SkillItem) => {
    const resp = await requests.post<SkillItem>("/app/ai/editSkill", skill);
    return ensureOk(resp);
  },
);

export const deleteSkill = createAsyncThunk<string, string>(
  "ai/deleteSkill",
  async (id: string) => {
    const resp = await requests.post("/app/ai/deleteSkill", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderSkills = createAsyncThunk<string[], string[]>(
  "ai/reorderSkills",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderSkills", { ids });
    ensureOk(resp);
    return ids;
  },
);

export const addAgentStrategy = createAsyncThunk<
  AgentStrategyItem,
  AgentStrategyItem
>("ai/addAgentStrategy", async (item: AgentStrategyItem) => {
  const resp = await requests.post<AgentStrategyItem>(
    "/app/ai/addAgentStrategy",
    item,
  );
  return ensureOk(resp);
});

export const editAgentStrategy = createAsyncThunk<
  AgentStrategyItem,
  AgentStrategyItem
>("ai/editAgentStrategy", async (item: AgentStrategyItem) => {
  const resp = await requests.post<AgentStrategyItem>(
    "/app/ai/editAgentStrategy",
    item,
  );
  return ensureOk(resp);
});

export const deleteAgentStrategy = createAsyncThunk<string, string>(
  "ai/deleteAgentStrategy",
  async (id: string) => {
    const resp = await requests.post("/app/ai/deleteAgentStrategy", { id });
    ensureOk(resp);
    return id;
  },
);

export const reorderAgentStrategies = createAsyncThunk<string[], string[]>(
  "ai/reorderAgentStrategies",
  async (ids: string[]) => {
    const resp = await requests.post("/app/ai/reorderAgentStrategies", { ids });
    ensureOk(resp);
    return ids;
  },
);

const aiSlice = createSlice({
  name: "ai",
  initialState,
  reducers: {
    setActiveTab: (state, action: PayloadAction<AiTabType>) => {
      state.activeTab = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAiConf.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAiConf.fulfilled, (state, action) => {
        state.loading = false;
        state.ocrs = action.payload.ocrs || [];
        state.models = action.payload.models || [];
        state.knowledgeBases = action.payload.knowledgeBases || [];
        state.memories = action.payload.memories || [];
        state.tts = action.payload.tts || [];
        state.asrs = action.payload.asrs || [];
        state.mcpTools = action.payload.mcpTools || [];
        state.skills = action.payload.skills || [];
        state.agentStrategies = action.payload.agentStrategies || [];
      })
      .addCase(fetchAiConf.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch config";
      })
      .addCase(setDefaultOcr.fulfilled, (state, action) => {
        state.ocrs.forEach((o) => {
          o.isDefault = o.id === action.payload;
        });
      })
      .addCase(setDefaultModel.fulfilled, (state, action) => {
        state.models.forEach((m) => {
          m.isDefault = m.id === action.payload;
        });
      })
      .addCase(setDefaultTts.fulfilled, (state, action) => {
        state.tts.forEach((t) => {
          t.isDefault = t.id === action.payload;
        });
      })
      .addCase(setDefaultAsr.fulfilled, (state, action) => {
        state.asrs.forEach((a) => {
          a.isDefault = a.id === action.payload;
        });
      })
      .addCase(addOcr.fulfilled, (state, action) => {
        if (action.payload) state.ocrs.push(action.payload);
      })
      .addCase(editOcr.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.ocrs.findIndex((o) => o.id === action.payload.id);
        if (index !== -1) {
          state.ocrs[index] = action.payload;
        }
      })
      .addCase(deleteOcr.fulfilled, (state, action) => {
        state.ocrs = state.ocrs.filter((o) => o.id !== action.payload);
      })
      .addCase(reorderOcrs.fulfilled, (state, action) => {
        const idMap = new Map(state.ocrs.map((o) => [o.id, o]));
        const newOcrs = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as OcrItem[];
        state.ocrs.forEach((o) => {
          if (!newOcrs.find((n) => n.id === o.id)) {
            newOcrs.push(o);
          }
        });
        state.ocrs = newOcrs;
      })
      .addCase(addModel.fulfilled, (state, action) => {
        if (action.payload) state.models.push(action.payload);
      })
      .addCase(editModel.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.models.findIndex((m) => m.id === action.payload.id);
        if (index !== -1) {
          state.models[index] = action.payload;
        }
      })
      .addCase(deleteModel.fulfilled, (state, action) => {
        state.models = state.models.filter((m) => m.id !== action.payload);
      })
      .addCase(reorderModels.fulfilled, (state, action) => {
        const idMap = new Map(state.models.map((m) => [m.id, m]));
        const newModels = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as ModelItem[];
        state.models.forEach((m) => {
          if (!newModels.find((n) => n.id === m.id)) {
            newModels.push(m);
          }
        });
        state.models = newModels;
      })
      .addCase(addKnowledgeBase.fulfilled, (state, action) => {
        if (action.payload) state.knowledgeBases.push(action.payload);
      })
      .addCase(editKnowledgeBase.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.knowledgeBases.findIndex(
          (k) => k.id === action.payload.id,
        );
        if (index !== -1) {
          state.knowledgeBases[index] = action.payload;
        }
      })
      .addCase(deleteKnowledgeBase.fulfilled, (state, action) => {
        state.knowledgeBases = state.knowledgeBases.filter(
          (k) => k.id !== action.payload,
        );
      })
      .addCase(reorderKnowledgeBases.fulfilled, (state, action) => {
        const idMap = new Map(state.knowledgeBases.map((k) => [k.id, k]));
        const newKbs = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as KnowledgeBaseItem[];
        state.knowledgeBases.forEach((k) => {
          if (!newKbs.find((n) => n.id === k.id)) {
            newKbs.push(k);
          }
        });
        state.knowledgeBases = newKbs;
      })
      .addCase(addMemory.fulfilled, (state, action) => {
        if (action.payload) state.memories.push(action.payload);
      })
      .addCase(editMemory.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.memories.findIndex(
          (m) => m.id === action.payload.id,
        );
        if (index !== -1) {
          state.memories[index] = action.payload;
        }
      })
      .addCase(deleteMemory.fulfilled, (state, action) => {
        state.memories = state.memories.filter((m) => m.id !== action.payload);
      })
      .addCase(reorderMemories.fulfilled, (state, action) => {
        const idMap = new Map(state.memories.map((m) => [m.id, m]));
        const newMemories = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as MemoryItem[];
        state.memories.forEach((m) => {
          if (!newMemories.find((n) => n.id === m.id)) {
            newMemories.push(m);
          }
        });
        state.memories = newMemories;
      })
      .addCase(addTts.fulfilled, (state, action) => {
        if (action.payload) state.tts.push(action.payload);
      })
      .addCase(editTts.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.tts.findIndex((t) => t.id === action.payload.id);
        if (index !== -1) {
          state.tts[index] = action.payload;
        }
      })
      .addCase(deleteTts.fulfilled, (state, action) => {
        state.tts = state.tts.filter((t) => t.id !== action.payload);
      })
      .addCase(reorderTts.fulfilled, (state, action) => {
        const idMap = new Map(state.tts.map((t) => [t.id, t]));
        const newItems = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as TtsItem[];
        state.tts.forEach((t) => {
          if (!newItems.find((n) => n.id === t.id)) {
            newItems.push(t);
          }
        });
        state.tts = newItems;
      })
      .addCase(addAsr.fulfilled, (state, action) => {
        if (action.payload) state.asrs.push(action.payload);
      })
      .addCase(editAsr.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.asrs.findIndex((a) => a.id === action.payload.id);
        if (index !== -1) {
          state.asrs[index] = action.payload;
        }
      })
      .addCase(deleteAsr.fulfilled, (state, action) => {
        state.asrs = state.asrs.filter((a) => a.id !== action.payload);
      })
      .addCase(reorderAsrs.fulfilled, (state, action) => {
        const idMap = new Map(state.asrs.map((a) => [a.id, a]));
        const newItems = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as AsrItem[];
        state.asrs.forEach((a) => {
          if (!newItems.find((n) => n.id === a.id)) {
            newItems.push(a);
          }
        });
        state.asrs = newItems;
      })
      .addCase(addMcpTool.fulfilled, (state, action) => {
        if (action.payload) state.mcpTools.push(action.payload);
      })
      .addCase(editMcpTool.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.mcpTools.findIndex(
          (t) => t.id === action.payload.id,
        );
        if (index !== -1) {
          state.mcpTools[index] = action.payload;
        }
      })
      .addCase(deleteMcpTool.fulfilled, (state, action) => {
        state.mcpTools = state.mcpTools.filter((t) => t.id !== action.payload);
      })
      .addCase(reorderMcpTools.fulfilled, (state, action) => {
        const idMap = new Map(state.mcpTools.map((t) => [t.id, t]));
        const newTools = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as McpToolItem[];
        state.mcpTools.forEach((t) => {
          if (!newTools.find((n) => n.id === t.id)) {
            newTools.push(t);
          }
        });
        state.mcpTools = newTools;
      })
      .addCase(addSkill.fulfilled, (state, action) => {
        if (action.payload) state.skills.push(action.payload);
      })
      .addCase(editSkill.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.skills.findIndex((s) => s.id === action.payload.id);
        if (index !== -1) {
          state.skills[index] = action.payload;
        }
      })
      .addCase(deleteSkill.fulfilled, (state, action) => {
        state.skills = state.skills.filter((s) => s.id !== action.payload);
      })
      .addCase(reorderSkills.fulfilled, (state, action) => {
        const idMap = new Map(state.skills.map((s) => [s.id, s]));
        const newSkills = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as SkillItem[];
        state.skills.forEach((s) => {
          if (!newSkills.find((n) => n.id === s.id)) {
            newSkills.push(s);
          }
        });
        state.skills = newSkills;
      })
      .addCase(addAgentStrategy.fulfilled, (state, action) => {
        if (action.payload) state.agentStrategies.push(action.payload);
      })
      .addCase(editAgentStrategy.fulfilled, (state, action) => {
        if (!action.payload) return;
        const index = state.agentStrategies.findIndex(
          (s) => s.id === action.payload.id,
        );
        if (index !== -1) {
          state.agentStrategies[index] = action.payload;
        }
      })
      .addCase(deleteAgentStrategy.fulfilled, (state, action) => {
        state.agentStrategies = state.agentStrategies.filter(
          (s) => s.id !== action.payload,
        );
      })
      .addCase(reorderAgentStrategies.fulfilled, (state, action) => {
        const idMap = new Map(state.agentStrategies.map((s) => [s.id, s]));
        const newItems = action.payload
          .map((id) => idMap.get(id))
          .filter(Boolean) as AgentStrategyItem[];
        state.agentStrategies.forEach((s) => {
          if (!newItems.find((n) => n.id === s.id)) {
            newItems.push(s);
          }
        });
        state.agentStrategies = newItems;
      });
  },
});

export const { setActiveTab } = aiSlice.actions;
export default aiSlice.reducer;

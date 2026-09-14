/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:22:48
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:22:48
 */
import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { Descendant } from "slate";
import { agentChat } from "utils";

export interface ChatMessage extends Agent.ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  loading?: boolean;
  error?: string;
}

export interface PendingImage {
  cacheKey: string;
  ext: string;
}

export interface AgentState {
  selectedModelId: string;
  messages: ChatMessage[];
  loading: boolean;
  currentChatId: string | null;
  showHistory: boolean;
  inputValue: string;
  inputDoc: Descendant[];
  pendingImages: PendingImage[];
}

const initialState: AgentState = {
  selectedModelId: "",
  messages: [],
  loading: false,
  currentChatId: null,
  showHistory: false,
  inputValue: "",
  inputDoc: agentChat.emptyInputDoc(),
  pendingImages: [],
};

const agentSlice = createSlice({
  name: "agent",
  initialState,
  reducers: {
    setSelectedModelId: (state, action: PayloadAction<string>) => {
      state.selectedModelId = action.payload;
    },
    setMessages: (state, action: PayloadAction<ChatMessage[]>) => {
      state.messages = action.payload;
    },
    addMessages: (state, action: PayloadAction<ChatMessage[]>) => {
      state.messages = [...state.messages, ...action.payload];
    },
    updateMessage: (
      state,
      action: PayloadAction<{ id: string; updates: Partial<ChatMessage> }>,
    ) => {
      const { id, updates } = action.payload;
      const index = state.messages.findIndex((m) => m.id === id);
      if (index !== -1) {
        state.messages[index] = { ...state.messages[index], ...updates };
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setCurrentChatId: (state, action: PayloadAction<string | null>) => {
      state.currentChatId = action.payload;
    },
    setShowHistory: (state, action: PayloadAction<boolean>) => {
      state.showHistory = action.payload;
    },
    clearMessages: (state) => {
      state.messages = [];
      state.currentChatId = null;
    },
    setInputValue: (state, action: PayloadAction<string>) => {
      state.inputValue = action.payload;
    },
    setInputDoc: (state, action: PayloadAction<Descendant[]>) => {
      state.inputDoc = action.payload;
    },
    addPendingImage: (state, action: PayloadAction<PendingImage>) => {
      state.pendingImages.push(action.payload);
    },
    removePendingImage: (state, action: PayloadAction<string>) => {
      state.pendingImages = state.pendingImages.filter(
        (img) => img.cacheKey !== action.payload,
      );
    },
    clearPendingImages: (state) => {
      state.pendingImages = [];
    },
    clearInput: (state) => {
      state.inputValue = "";
      state.inputDoc = agentChat.emptyInputDoc();
      state.pendingImages = [];
    },
    resetAgentState: () => initialState,
    deleteMessage: (state, action: PayloadAction<string>) => {
      state.messages = state.messages.filter((m) => m.id !== action.payload);
    },
  },
});

export const {
  setSelectedModelId,
  setMessages,
  addMessages,
  updateMessage,
  setLoading,
  setCurrentChatId,
  setShowHistory,
  clearMessages,
  setInputValue,
  setInputDoc,
  addPendingImage,
  removePendingImage,
  clearPendingImages,
  clearInput,
  resetAgentState,
  deleteMessage,
} = agentSlice.actions;

export default agentSlice.reducer;

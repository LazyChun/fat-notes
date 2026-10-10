/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:40:53
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 00:40:53
 */
import {
  createSlice,
  type PayloadAction,
  type SliceCaseReducers,
  type SliceSelectors,
} from "@reduxjs/toolkit";
import type { ReactNode } from "react";

export type BlockModalShowKind = "custom" | "block";

/** 打开时所在画布的时间上下文快照（全局弹层不在画布 TimeContext 内） */
export interface BlockModalTimeSnapshot {
  relativeTime?: string;
  startTime?: string;
  endTime?: string;
  refreshTime?: number;
}

export interface BlockModalCustomConfig {
  kind: "custom";
  props?: Record<string, unknown>;
  content?: ReactNode;
}

export interface BlockModalBlockConfig {
  kind: "block";
  boardId: string;
  blockId: string;
  props?: Record<string, unknown>;
  blockItem?: Block.Item;
  blocksOverride?: Block.Item[];
  boardPath?: string;
  renderedBlockIds?: string[];
  time?: BlockModalTimeSnapshot;
}

export type BlockModalShowPayload =
  | BlockModalCustomConfig
  | BlockModalBlockConfig;

export interface BlockDrawerCustomConfig {
  kind: "custom";
  props?: Record<string, unknown>;
  content?: ReactNode;
}

export interface BlockDrawerBlockConfig {
  kind: "block";
  boardId: string;
  blockId: string;
  props?: Record<string, unknown>;
  blockItem?: Block.Item;
  blocksOverride?: Block.Item[];
  boardPath?: string;
  renderedBlockIds?: string[];
  time?: BlockModalTimeSnapshot;
}

export type BlockDrawerShowPayload =
  | BlockDrawerCustomConfig
  | BlockDrawerBlockConfig;

export interface BlockMessageCustomConfig {
  kind: "custom";
  props?: Record<string, unknown>;
  content?: ReactNode;
}

export interface BlockMessageBlockConfig {
  kind: "block";
  boardId: string;
  blockId: string;
  props?: Record<string, unknown>;
  blockItem?: Block.Item;
  blocksOverride?: Block.Item[];
  boardPath?: string;
  renderedBlockIds?: string[];
  time?: BlockModalTimeSnapshot;
}

export type BlockMessageShowPayload =
  | BlockMessageCustomConfig
  | BlockMessageBlockConfig;

export interface BlockNotificationCustomConfig {
  kind: "custom";
  props?: Record<string, unknown>;
  content?: ReactNode;
}

export interface BlockNotificationBlockConfig {
  kind: "block";
  boardId: string;
  blockId: string;
  props?: Record<string, unknown>;
  blockItem?: Block.Item;
  blocksOverride?: Block.Item[];
  boardPath?: string;
  renderedBlockIds?: string[];
  time?: BlockModalTimeSnapshot;
}

export type BlockNotificationShowPayload =
  | BlockNotificationCustomConfig
  | BlockNotificationBlockConfig;

export interface BlockModalInstance {
  open: boolean;
  config: BlockModalShowPayload;
}

export interface BlockDrawerInstance {
  open: boolean;
  config: BlockDrawerShowPayload;
}

export interface BlockMessageInstance {
  open: boolean;
  config: BlockMessageShowPayload;
}

export interface BlockNotificationInstance {
  open: boolean;
  config: BlockNotificationShowPayload;
}

export interface BlockModalState {
  modals: Record<string, BlockModalInstance>;
  drawers: Record<string, BlockDrawerInstance>;
  messages: Record<string, BlockMessageInstance>;
  notifications: Record<string, BlockNotificationInstance>;
}

const initialState: BlockModalState = {
  modals: {},
  drawers: {},
  messages: {},
  notifications: {},
};

export const blockModalSlice = createSlice<
  BlockModalState,
  SliceCaseReducers<BlockModalState>,
  string,
  SliceSelectors<BlockModalState>
>({
  name: "blockModal",
  initialState,
  reducers: {
    onShowBlockModal: (
      state,
      action: PayloadAction<{ id: string; config: BlockModalShowPayload }>,
    ) => {
      const { id, config } = action.payload;
      state.modals[id] = { open: true, config };
    },
    onHideBlockModal: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      const inst = state.modals[id];
      if (inst) {
        inst.open = false;
      }
    },
    onClearBlockModal: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      delete state.modals[id];
    },
    onShowBlockDrawer: (
      state,
      action: PayloadAction<{ id: string; config: BlockDrawerShowPayload }>,
    ) => {
      const { id, config } = action.payload;
      state.drawers[id] = { open: true, config };
    },
    onHideBlockDrawer: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      const inst = state.drawers[id];
      if (inst) {
        inst.open = false;
      }
    },
    onClearBlockDrawer: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      delete state.drawers[id];
    },
    onShowBlockMessage: (
      state,
      action: PayloadAction<{ id: string; config: BlockMessageShowPayload }>,
    ) => {
      const { id, config } = action.payload;
      state.messages[id] = { open: true, config };
    },
    onHideBlockMessage: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      const inst = state.messages[id];
      if (inst) {
        inst.open = false;
      }
    },
    onClearBlockMessage: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      delete state.messages[id];
    },
    onShowBlockNotification: (
      state,
      action: PayloadAction<{
        id: string;
        config: BlockNotificationShowPayload;
      }>,
    ) => {
      const { id, config } = action.payload;
      state.notifications[id] = { open: true, config };
    },
    onHideBlockNotification: (state, action: PayloadAction<{ id: string }>) => {
      const { id } = action.payload;
      const inst = state.notifications[id];
      if (inst) {
        inst.open = false;
      }
    },
    onClearBlockNotification: (
      state,
      action: PayloadAction<{ id: string }>,
    ) => {
      const { id } = action.payload;
      delete state.notifications[id];
    },
    onResetBlockModals: (state, action: PayloadAction<undefined>) => {
      return initialState;
    },
  },
});

export const {
  onShowBlockModal,
  onHideBlockModal,
  onClearBlockModal,
  onShowBlockDrawer,
  onHideBlockDrawer,
  onClearBlockDrawer,
  onShowBlockMessage,
  onHideBlockMessage,
  onClearBlockMessage,
  onShowBlockNotification,
  onHideBlockNotification,
  onClearBlockNotification,
  onResetBlockModals,
} = blockModalSlice.actions;

export default blockModalSlice.reducer;

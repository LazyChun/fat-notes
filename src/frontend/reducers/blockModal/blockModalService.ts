/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:40:49
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 00:40:49
 */
import { store } from "reducers/index";
import {
  onClearBlockMessage,
  onClearBlockNotification,
  onClearBlockDrawer,
  onClearBlockModal,
  onHideBlockMessage,
  onHideBlockNotification,
  onHideBlockDrawer,
  onHideBlockModal,
  onResetBlockModals,
  onShowBlockMessage,
  onShowBlockNotification,
  onShowBlockDrawer,
  onShowBlockModal,
  type BlockDrawerShowPayload,
  type BlockMessageShowPayload,
  type BlockModalShowPayload,
  type BlockNotificationShowPayload,
} from "./blockModalSlice";

export const blockModalService = {
  showModal: (id: string, config: BlockModalShowPayload) => {
    store.dispatch(onShowBlockModal({ id, config }));
  },
  hideModal: (id: string) => {
    store.dispatch(onHideBlockModal({ id }));
  },
  clearModal: (id: string) => {
    store.dispatch(onClearBlockModal({ id }));
  },
  showDrawer: (id: string, config: BlockDrawerShowPayload) => {
    store.dispatch(onShowBlockDrawer({ id, config }));
  },
  hideDrawer: (id: string) => {
    store.dispatch(onHideBlockDrawer({ id }));
  },
  clearDrawer: (id: string) => {
    store.dispatch(onClearBlockDrawer({ id }));
  },
  showMessage: (id: string, config: BlockMessageShowPayload) => {
    store.dispatch(onShowBlockMessage({ id, config }));
  },
  hideMessage: (id: string) => {
    store.dispatch(onHideBlockMessage({ id }));
  },
  clearMessage: (id: string) => {
    store.dispatch(onClearBlockMessage({ id }));
  },
  showNotification: (id: string, config: BlockNotificationShowPayload) => {
    store.dispatch(onShowBlockNotification({ id, config }));
  },
  hideNotification: (id: string) => {
    store.dispatch(onHideBlockNotification({ id }));
  },
  clearNotification: (id: string) => {
    store.dispatch(onClearBlockNotification({ id }));
  },
  reset: () => {
    store.dispatch(onResetBlockModals(undefined));
  },
};

export default blockModalService;

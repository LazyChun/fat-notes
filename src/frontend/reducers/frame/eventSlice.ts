/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:27:32
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:27:32
 */
import {
  createSlice,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { groupBy, isEmpty, keysIn } from "lodash";

export const eventSlice = createSlice<
  EventActionState.Value,
  SliceCaseReducers<EventActionState.Value>,
  string,
  SliceSelectors<EventActionState.Value>
>({
  name: "eventAction",
  initialState: {
    actionsStorage: {},
  },
  reducers: {
    // 添加eventItem
    onAddToEventItem: (state, action) => {
      const eventItem: EventAction.EventItem = action.payload;
      const boardId = eventItem.boardId;
      const boardStorage = state.actionsStorage[boardId] || [];
      if (isEmpty(boardStorage)) {
        state.actionsStorage[boardId] = [eventItem];
      }
      if (eventItem.type === "drill") {
        if (boardStorage.find((item) => item.type === "drill")) {
          const newBoardStorage = boardStorage.map((item) => {
            if (item.type === "drill") {
              return eventItem;
            }
            return item;
          });
          state.actionsStorage[boardId] = newBoardStorage;
        } else {
          const newBoardStorage = boardStorage.concat(eventItem);
          state.actionsStorage[boardId] = newBoardStorage;
        }
        return;
      }

      boardStorage.push(eventItem);
      state.actionsStorage = state.actionsStorage;
    },

    // 批量添加eventItems
    onAddToEventItems: (state, action) => {
      const eventItems: EventAction.EventItem[] = action.payload;
      const groupByBoardIds = groupBy(eventItems, (item) => item.boardId);
      const boardIds = keysIn(groupByBoardIds);
      boardIds.forEach((boardId) => {
        const boardStorage = state.actionsStorage[boardId] || [];
        const eItems = groupByBoardIds[boardId] || [];
        const newItems = eItems.filter(
          (item) => !boardStorage.find((i) => i.actionId === item.actionId),
        );
        let filteredBoardStorage: EventAction.EventItem[] = [];
        const groupByActionId = groupBy(boardStorage, (item) => item.actionId);
        keysIn(groupByActionId).forEach((actionId) => {
          const fEItems = eItems.filter((item) => item.actionId === actionId);
          if (isEmpty(fEItems)) {
            filteredBoardStorage = filteredBoardStorage.concat(
              groupByActionId[actionId],
            );
          } else {
            filteredBoardStorage = filteredBoardStorage.concat(fEItems);
          }
        });
        if (!isEmpty(newItems)) {
          filteredBoardStorage = filteredBoardStorage.concat(newItems);
        }
        state.actionsStorage[boardId] = filteredBoardStorage;
      });
    },

    // 删除关联卡片中的事件
    onRemoveFromAction: (state, action) => {
      const { boardId, actionId } = action.payload;
      const boardStorage = state.actionsStorage[boardId];
      if (isEmpty(boardStorage)) {
        return;
      }
      state.actionsStorage[boardId] = boardStorage.filter((item) => {
        if (item.pipeLines?.find((p) => p.actionId === actionId)) {
          return false;
        }
        return true;
      });
    },

    // 删除被关联卡片中的事件
    onRemoveToEventItems: (state, action) => {
      const { boardId, eventIds }: { boardId: string; eventIds: string[] } =
        action.payload;
      const boardStorage = state.actionsStorage[boardId];
      if (isEmpty(boardStorage)) {
        return;
      }
      state.actionsStorage[boardId] = boardStorage.filter(
        (item) => !eventIds.find((id) => id === item.id),
      );
    },

    // 删除所有事件
    onClearAllEvents: (state, _action) => {
      state.actionsStorage = {};
    },

    // 删除仪表盘所有事件
    onClearBoardEvents: (state, action) => {
      const boardId = action.payload;
      state.actionsStorage[boardId] = [];
    },
  },
});

export const {
  onAddToEventItem,
  onRemoveFromAction,
  onRemoveToEventItems,
  onClearAllEvents,
  onClearBoardEvents,
  onAddToEventItems,
} = eventSlice.actions;

export default eventSlice.reducer;

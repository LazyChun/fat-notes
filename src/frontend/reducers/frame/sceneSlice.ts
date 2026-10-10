/*
 * 场景组件运行时页面状态
 * 记录运行时通过事件切换到的页面，仅存在于内存中，不写入看板配置
 */
import {
  createSlice,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";

export const sceneSlice = createSlice<
  SceneState.Value,
  SliceCaseReducers<SceneState.Value>,
  string,
  SliceSelectors<SceneState.Value>
>({
  name: "scene",
  initialState: {
    // 场景组件id -> 当前展示的页面boxId
    activePages: {},
  },
  reducers: {
    // 切换场景页面
    onSwitchScenePage: (state, action) => {
      const { blockId, boxId }: { blockId: string; boxId: string } =
        action.payload;
      if (!blockId || !boxId) {
        return;
      }
      state.activePages = { ...state.activePages, [blockId]: boxId };
    },
    // 移除场景的运行时页面记录（如页面被删除）
    onRemoveSceneActivePage: (state, action) => {
      const blockId: string = action.payload;
      if (state.activePages[blockId]) {
        state.activePages = { ...state.activePages };
        delete state.activePages[blockId];
      }
    },
    // 清空所有场景的运行时页面记录
    onClearSceneActivePages: (state) => {
      state.activePages = {};
    },
  },
});

export const {
  onSwitchScenePage,
  onRemoveSceneActivePage,
  onClearSceneActivePages,
} = sceneSlice.actions;

export default sceneSlice.reducer;

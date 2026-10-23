import { useRef } from "react";
import { useAppDispatch } from "reducers/store";
import {
  openNewBlockConfig,
  OpenNewBlockParams,
} from "./openNewBlockConfig";

const DRAG_THRESHOLD = 4;

// 区分单击与拖拽：只有几乎没移动时才打开配置抽屉 - AgentCode
export const usePaletteBlockClick = (params: OpenNewBlockParams) => {
  const dispatch = useAppDispatch();
  const dragRef = useRef({ x: 0, y: 0, moved: false });

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const start = dragRef.current;
    if (
      Math.abs(event.clientX - start.x) + Math.abs(event.clientY - start.y) >
      DRAG_THRESHOLD
    ) {
      start.moved = true;
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (event.button !== 0 || dragRef.current.moved) {
      return;
    }
    dispatch(openNewBlockConfig(params));
  };

  return { onPointerDown, onPointerMove, onPointerUp };
};

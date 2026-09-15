import { createContext, ReactNode } from "react";
import type { UniqueIdentifier } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
export interface FatTableContextType {
  // th类名
  thClass: string;
  // 列排序相关
  active: UniqueIdentifier;
  over: UniqueIdentifier | undefined;
  direction?: "left" | "right";

  // 是否可拖拽
  resizable?: boolean;
  // col是否可排序
  sortable?: boolean;

  // 是否在列宽拖拽中
  resizing: boolean;
  setResizing: (resizing: boolean) => void;

  // 设置鼠标位置
  setCursorPlace: (place: string) => void;

  // row排序相关
  setActivatorNodeRef?: (element: HTMLElement | null) => void;
  listeners?: SyntheticListenerMap;

  sortDragButton?:
    | ((
        setActivatorNodeRef: (element: HTMLElement | null) => void,
        listeners: SyntheticListenerMap
      ) => ReactNode)
    | ReactNode;

  // 行是否可排序
  rowSortable?: boolean;
}

export const FatTableContext = createContext<FatTableContextType>({
  thClass: "",
  active: -1,
  over: -1,
  resizing: false,
  setResizing: () => {},
  setCursorPlace: () => {},
});

export interface RowContextType {
  // row排序相关
  setActivatorNodeRef?: (element: HTMLElement | null) => void;
  listeners?: SyntheticListenerMap;
}

export const RowContext = createContext<RowContextType>({});

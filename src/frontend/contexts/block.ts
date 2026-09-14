import { createContext } from "react";

export interface BlockContextType {
  // 是否在配置中
  inConfig: boolean;
  readonly?: boolean;
  item?: Block.Item;
  allLinklines?: Block.LinkLine[];
  wrapId: string;
  rowHeight: number;
  draggableField?: string;
  boardId: string;
}

export const BlockContext = createContext<BlockContextType>({
  inConfig: false,
  readonly: false,
  item: undefined,
  allLinklines: [],
  wrapId: "",
  boardId: "",
  rowHeight: 8,
  draggableField: "draggableField",
});

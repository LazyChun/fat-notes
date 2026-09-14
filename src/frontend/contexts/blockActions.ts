/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:56:01
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 16:56:28
 */
import { createContext } from "react";

interface BlockActionsContextType {
  actionState: Action.OpenSelected;
  cBlock: Block.Item;
  setActionState: (state: Action.OpenSelected) => void;
  onClose: () => void;
}

export const BlockActionsContext = createContext<BlockActionsContextType>({
  actionState: undefined,
  setActionState: () => {},
  onClose: () => {},
  cBlock: undefined,
});

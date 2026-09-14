/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:42:41
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:42:41
 */
import { createContext } from "react";

interface ActionExecContextType {
  boardPath?: string;
  renderedBlockIds?: string[];
  blocksOverride?: Block.Instance[];
}

export const ActionExecContext = createContext<ActionExecContextType>({
  boardPath: undefined,
  renderedBlockIds: undefined,
  blocksOverride: undefined,
});

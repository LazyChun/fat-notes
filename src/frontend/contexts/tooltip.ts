/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:53:24
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:53:24
 */
import { createContext } from "react";

interface TooltipContextType {
  onSetPos: (x: number, y: number) => void;
  onSetHoverData: (data: any) => void;
}

export const TooltipContext = createContext<TooltipContextType>({
  onSetPos: () => {},
  onSetHoverData: () => {},
});

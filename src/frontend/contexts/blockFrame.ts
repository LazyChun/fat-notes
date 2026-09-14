/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:57:53
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:57:53
 */
import { createContext } from "react";

interface BlockFrameContextType {
  panelBg: string;
  // 当前图表加载状态
  loading: boolean;
  // 设置图表加载状态
  setLoading: (loading: boolean) => void;
}

export const BlockFrameContext = createContext<BlockFrameContextType>({
  panelBg: "white",
  loading: false,
  setLoading: () => {},
});

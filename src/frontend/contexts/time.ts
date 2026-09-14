/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:45:58
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:45:58
 */
import { createContext } from "react";

interface TimeContextType {
  relativeTime?: string;
  startTime?: string;
  endTime?: string;
  refreshTime?: number;
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => void;
}

export const TimeContext = createContext<TimeContextType>({
  onUpdateTime: () => {},
});

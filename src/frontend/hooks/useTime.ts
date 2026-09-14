/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:13:59
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:13:59
 */
import { Reducer, useEffect, useMemo, useReducer } from "react";
import { time } from "utils";

// 定义 Action 类型
type TimeAction = {
  type: "UPDATE_TIME";
  relativeTime: string;
  startTime: string;
  endTime: string;
  refreshTime?: number;
};

interface TimeMap {
  relativeTime?: string;
  startTime?: string;
  endTime?: string;
  refreshTime: number;
}

const timeReducer: Reducer<TimeMap, TimeAction> = (state, action) => {
  switch (action.type) {
    case "UPDATE_TIME":
      return {
        ...state,
        startTime: action.startTime,
        endTime: action.endTime,
        relativeTime: action.relativeTime,
        refreshTime: action.refreshTime || new Date().getTime(),
      };
    default:
      return state;
  }
};

interface UseTimeProps {
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
}

const useTime = (props: UseTimeProps) => {
  const { relativeTime: rTime, startTime: sTime, endTime: eTime } = props;
  const [initRelativeTime, initStartTime, initEndTime] = useMemo(() => {
    let iRTime = rTime;
    if (rTime) {
      iRTime = rTime;
    } else if (sTime && eTime) {
      iRTime = "";
    } else {
      iRTime = "/y";
    }
    if (iRTime) {
      const [start, end] = time.parseShortcutValue(iRTime);
      return [iRTime, start, end];
    } else {
      return ["", sTime, eTime];
    }
  }, [rTime, sTime, eTime]);
  const [timeMap, dispatch] = useReducer(timeReducer, {
    relativeTime: initRelativeTime,
    startTime: initStartTime,
    endTime: initEndTime,
    refreshTime: undefined,
  });
  const { relativeTime, startTime, endTime, refreshTime } = timeMap;
  // 更新时间
  const onUpdateTime = (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => {
    if (relativeTime) {
      const [sTime, eTime] = time.parseShortcutValue(relativeTime);
      dispatch({
        type: "UPDATE_TIME",
        relativeTime,
        startTime: sTime,
        endTime: eTime,
      });
    } else {
      dispatch({ type: "UPDATE_TIME", relativeTime, startTime, endTime });
    }
  };
  useEffect(() => {
    if (rTime || (sTime && eTime)) {
      onUpdateTime(rTime, sTime, eTime);
    }
  }, [rTime, sTime, eTime]);
  return { relativeTime, startTime, endTime, refreshTime, onUpdateTime };
};

export default useTime;

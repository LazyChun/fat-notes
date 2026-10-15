import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./TimeSelector.less";
import {
  AbsoluteTimePicker,
  QuickRanges,
  RecentlyUsed,
  Refresh,
  AutoRefresh,
  CalendarPicker,
  Content,
} from "./components";
import { Select } from "antd";
import dayjs from "dayjs";
import { useI18n } from "hooks";
import { When } from "react-if";
import { time } from "utils";
import { ClockCircleOutlined } from "@ant-design/icons";
import { useSafeState } from "ahooks";
import { chunk, uniqBy } from "lodash";
import type { CalendarDateMark } from "./components";

export interface RecentlyItem {
  relativeTime?: string;
  startTime?: string;
  endTime?: string;
}

export type { CalendarDateMark };

interface TimeSelectorProps {
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
  showRefresh?: boolean;
  autoRefresh?: boolean;
  // 模式：default 默认（相对时间 + 绝对时间）；calendar 日历（任意历史日期单日选择） - AgentCode
  mode?: "default" | "calendar";
  // 日历模式：指定日期染色（如交易日标记） - AgentCode
  calendarDateMarks?: CalendarDateMark[];
  // 更新时间
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => void;
}

// 通用时间选择器
const TimeSelector = (props: TimeSelectorProps) => {
  const {
    startTime,
    endTime,
    relativeTime,
    onUpdateTime,
    showRefresh,
    autoRefresh,
    mode = "default",
    calendarDateMarks,
  } = props;
  const i18n = useI18n();
  const [open, setOpen] = useSafeState(false);
  const local = useMemo(() => {
    return time.getLocalStorage();
  }, []);
  // 精确到秒时抬高下拉，避免 RangePicker 确定按钮被裁切（与 AbsoluteTimePicker 持久化状态对齐） - AgentCode
  const [showSeconds, setShowSeconds] = useSafeState(() =>
    local.get("showSeconds", false),
  );
  // 选择框显示值（依赖 i18n.text：插件 IntlProvider 合并宿主消息后需重算） - AgentCode
  const timeValue = useMemo(() => {
    if (relativeTime) {
      return time.getRelatvieTimeText(i18n.text, relativeTime);
    }
    // 日历模式：同一天范围仅显示日期 - AgentCode
    if (mode === "calendar" && startTime && endTime) {
      const s = dayjs(startTime);
      const e = dayjs(endTime);
      if (s.isValid() && e.isValid() && s.isSame(e, "day")) {
        return s.format("YYYY-MM-DD");
      }
    }
    return startTime + " ~ " + endTime;
  }, [startTime, endTime, relativeTime, i18n.text, mode]);

  const handleClose = () => {
    setOpen(false);
  };

  const handleUpdateTime = (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => {
    onUpdateTime(relativeTime, startTime, endTime);
    const recentItems = local.get<RecentlyItem[]>("recentlyItems", []);
    const newItems = uniqBy(
      [{ relativeTime, startTime, endTime }, ...recentItems],
      (item) => JSON.stringify(item),
    );
    local.set("recentlyItems", chunk(newItems, 20)[0]);
  };

  const handleRefresh = () => {
    onUpdateTime(relativeTime, startTime, endTime);
  };

  return (
    <div className={classNames(styles.container)}>
      <Select
        prefix={<ClockCircleOutlined />}
        className={classNames(styles.select)}
        value={timeValue}
        open={open}
        onOpenChange={(v) => v && setOpen(v)}
        popupMatchSelectWidth={false}
        classNames={{ popup: { root: classNames(styles.dropdownClass) } }}
        getPopupContainer={() => document.body}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        popupRender={() => {
          return (
            <Content
              className={classNames(styles.content, {
                [styles.contentWithSeconds]: showSeconds,
              })}
              onClose={() => handleClose()}
            >
              <div className={classNames(styles.left)}>
                <AbsoluteTimePicker
                  onUpdateTime={handleUpdateTime}
                  startTime={startTime}
                  endTime={endTime}
                  relativeTime={relativeTime}
                  onClose={handleClose}
                  onShowSecondsChange={setShowSeconds}
                />
                <RecentlyUsed
                  open={open}
                  onUpdateTime={handleUpdateTime}
                  onClose={handleClose}
                />
              </div>
              <div className={classNames(styles.right)}>
                {/* 日历模式：右侧相对时间替换为日历 - AgentCode */}
                {mode === "calendar" ? (
                  <CalendarPicker
                    onUpdateTime={handleUpdateTime}
                    startTime={startTime}
                    endTime={endTime}
                    relativeTime={relativeTime}
                    onClose={handleClose}
                    dateMarks={calendarDateMarks}
                  />
                ) : (
                  <QuickRanges
                    onUpdateTime={handleUpdateTime}
                    relativeTime={relativeTime}
                    onClose={handleClose}
                  />
                )}
              </div>
            </Content>
          );
        }}
      />

      <When condition={autoRefresh}>
        <AutoRefresh onRefresh={handleRefresh} />
      </When>
      <When condition={showRefresh}>
        <Refresh onRefresh={handleRefresh} />
      </When>
    </div>
  );
};

export default TimeSelector;

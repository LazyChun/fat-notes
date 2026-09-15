/**
 * 日历模式时间选择：任意历史日期单日选择（仅禁用未来日期），选中即返回该天起止时间
 *
 * @author AgentCode
 * @date 2026-08-17
 */
import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./CalendarPicker.less";
import { Calendar } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useI18n } from "hooks";
import { TIME_FORMAT } from "@/utils/time";

/** 日历染色配置：给指定日期叠加自定义颜色（如交易日标记） - AgentCode */
export interface CalendarDateMark {
  // 日期，YYYY-MM-DD
  date: string;
  // 文字颜色
  color?: string;
  // 背景颜色
  background?: string;
}

interface CalendarPickerProps {
  // 更新时间
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => void;
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
  onClose: () => void;
  // 指定日期染色（如交易日标记） - AgentCode
  dateMarks?: CalendarDateMark[];
}

// 日历模式：任意历史日期单日选择 - AgentCode
const CalendarPicker = (props: CalendarPickerProps) => {
  const { onUpdateTime, startTime, endTime, relativeTime, onClose, dateMarks } =
    props;
  const i18n = useI18n();

  // 不限制历史范围，仅禁用未来日期（未来无行情数据） - AgentCode
  const maxDate = useMemo(() => dayjs().endOf("day"), []);

  const disabledDate = (current: Dayjs) => current.isAfter(maxDate, "day");

  // 当前选中天（绝对时间还原；相对时间时不高亮、面板回到当月） - AgentCode
  const value = useMemo(() => {
    if (!relativeTime && startTime && endTime) {
      const d = dayjs(startTime);
      if (d.isValid()) return d;
    }
    return null;
  }, [relativeTime, startTime, endTime]);

  // 选中某天 → 该天 00:00:00 ~ 23:59:59 - AgentCode
  // antd Calendar 头部翻月/切年也会触发 onSelect（source 为 undefined），
  // 仅点击具体日期（source === "date"）才提交并关闭 - AgentCode
  const handleSelect = (d: Dayjs, info: { source?: string }) => {
    if (info.source !== "date") return;
    if (d.isAfter(maxDate, "day")) return;
    onUpdateTime(
      "",
      d.startOf("day").format(TIME_FORMAT),
      d.endOf("day").format(TIME_FORMAT),
    );
    onClose();
  };

  // 染色索引：YYYY-MM-DD → mark - AgentCode
  const markMap = useMemo(() => {
    const map = new Map<string, CalendarDateMark>();
    for (const mark of dateMarks ?? []) {
      // dayjs(undefined) 会解析为今天，必须先过滤空日期 - AgentCode
      if (!mark?.date) continue;
      const d = dayjs(mark.date);
      if (d.isValid()) map.set(d.format("YYYY-MM-DD"), mark);
    }
    return map;
  }, [dateMarks]);

  // 日期格渲染：复刻 antd mini 日历默认结构，命中染色的日期叠加自定义颜色 - AgentCode
  // 选中态/禁用态优先保持 antd 默认样式（避免内联色覆盖高亮与置灰） - AgentCode
  const fullCellRender = (
    current: Dayjs,
    info: { type?: string },
  ): React.ReactNode => {
    if (info.type !== "date") return undefined;
    const key = current.format("YYYY-MM-DD");
    const mark = markMap.get(key);
    const marked =
      mark &&
      !disabledDate(current) &&
      !(value && current.isSame(value, "day")) &&
      Boolean(mark.color || mark.background);
    return (
      <div
        className={classNames("ant-picker-cell-inner", "ant-calendar-date", {
          [`${styles.markedCell}`]: Boolean(marked),
        })}
        style={
          marked
            ? { color: mark.color, background: mark.background }
            : undefined
        }
      >
        <div className="ant-calendar-date-value">
          {String(current.date()).padStart(2, "0")}
        </div>
      </div>
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.header)}>
        <div className={classNames(styles.title)}>
          {i18n.text("time.calendar.title")}
        </div>
      </div>
      <div className={classNames(styles.calendar)}>
        <Calendar
          fullscreen={false}
          value={value ?? undefined}
          disabledDate={disabledDate}
          onSelect={handleSelect}
          fullCellRender={fullCellRender}
        />
      </div>
    </div>
  );
};

export default CalendarPicker;

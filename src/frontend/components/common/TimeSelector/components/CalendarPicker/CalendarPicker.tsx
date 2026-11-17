/**
 * 日历模式时间选择：任意历史日期单日选择（仅禁用未来日期），选中即返回该天起止时间
 *
 * @author AgentCode
 * @date 2026-08-17
 */
import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./CalendarPicker.less";
import { Calendar } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useSafeState } from "ahooks";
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

  // 已提交选中天（绝对时间还原；相对时间时无选中高亮） - AgentCode
  const selectedDate = useMemo(() => {
    if (!relativeTime && startTime && endTime) {
      const d = dayjs(startTime);
      if (d.isValid()) return d;
    }
    return null;
  }, [relativeTime, startTime, endTime]);

  // 面板定位与选中值分离：受控 value 不随切月更新时，头部年月下拉会切不过去 - AgentCode
  const [panelValue, setPanelValue] = useSafeState<Dayjs>(
    () => selectedDate ?? dayjs(),
  );

  // 外部选中变化（最近使用/父级回填）时，面板跟到该月 - AgentCode
  useEffect(() => {
    if (selectedDate) {
      setPanelValue(selectedDate);
    }
  }, [selectedDate, setPanelValue]);

  // 头部翻月/切年：只挪面板，不提交；点具体日期才提交并关闭 - AgentCode
  const handleSelect = (d: Dayjs, info: { source?: string }) => {
    setPanelValue(d);
    if (info.source !== "date") return;
    if (d.isAfter(maxDate, "day")) return;
    onUpdateTime(
      "",
      d.startOf("day").format(TIME_FORMAT),
      d.endOf("day").format(TIME_FORMAT),
    );
    onClose();
  };

  // 面板跨越月/年时同步定位（与 onSelect 互补，保证受控 value 跟上） - AgentCode
  const handlePanelChange = (d: Dayjs) => {
    setPanelValue(d);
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
  // 选中态以已提交 selectedDate 为准（面板翻月时 value 会变，不能跟 panelValue） - AgentCode
  const fullCellRender = (
    current: Dayjs,
    info: { type?: string },
  ): React.ReactNode => {
    if (info.type !== "date") return undefined;
    const key = current.format("YYYY-MM-DD");
    const mark = markMap.get(key);
    const isSelected = Boolean(
      selectedDate && current.isSame(selectedDate, "day"),
    );
    const marked =
      mark &&
      !disabledDate(current) &&
      !isSelected &&
      Boolean(mark.color || mark.background);
    return (
      <div
        className={classNames("ant-picker-cell-inner", "ant-calendar-date", {
          [`${styles.markedCell}`]: Boolean(marked),
          [`${styles.selectedCell}`]: isSelected,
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
          value={panelValue}
          disabledDate={disabledDate}
          onSelect={handleSelect}
          onPanelChange={handlePanelChange}
          fullCellRender={fullCellRender}
        />
      </div>
    </div>
  );
};

export default CalendarPicker;

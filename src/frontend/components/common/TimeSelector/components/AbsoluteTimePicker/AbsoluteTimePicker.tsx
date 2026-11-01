import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./AbsoluteTimePicker.less";
import { useI18n } from "hooks";
import { DatePicker, Checkbox } from "antd";
import { TIME_FORMAT } from "@/utils/time";
import type { GetProps } from "antd";
import dayjs from "dayjs";
import { time } from "utils";
import { useSafeState } from "ahooks";

type RangePickerProps = GetProps<typeof DatePicker.RangePicker>;
type RangeValueType<T> = [T, T];
const { RangePicker } = DatePicker;

interface AbsoluteTimePickerProps {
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
  // 精确到秒开关变化时通知外层调整下拉高度，避免确定按钮被裁切 - AgentCode
  onShowSecondsChange?: (showSeconds: boolean) => void;
}

const AbsoluteTimePicker = (props: AbsoluteTimePickerProps) => {
  const {
    onUpdateTime,
    startTime,
    endTime,
    relativeTime,
    onClose,
    onShowSecondsChange,
  } = props;
  const i18n = useI18n();

  const local = useMemo(() => {
    return time.getLocalStorage();
  }, []);

  const [showSeconds, setShowSeconds] = useSafeState<boolean>(
    local.get("showSeconds", false),
  );

  // 切换精确到秒：同步持久化并通知外层抬高下拉 - AgentCode
  const handleCheckSeconds = (checked: boolean) => {
    local.set("showSeconds", checked);
    setShowSeconds(checked);
    onShowSecondsChange?.(checked);
  };

  // 选择绝对时间：开始/结束任一为空时不提交、不关闭，等待完整区间 - AgentCode
  const hanldeSelectTime = (value: RangePickerProps["value"]) => {
    const [sTime, eTime] = value ?? [];
    if (!sTime || !eTime) {
      return;
    }
    onUpdateTime("", sTime.format(TIME_FORMAT), eTime.format(TIME_FORMAT));
    onClose();
  };
  const timeValue = useMemo(() => {
    if (relativeTime) {
      return null;
    }
    if (!startTime || !endTime) {
      return null;
    }
    return [dayjs(startTime), dayjs(endTime)] as RangeValueType<dayjs.Dayjs>;
  }, [relativeTime, startTime, endTime]);
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.header)}>
        <div className={classNames(styles.title)}>
          {i18n.text("time.absolute.title")}
        </div>
        <Checkbox
          checked={showSeconds}
          onClick={() => handleCheckSeconds(!showSeconds)}
          className={classNames(styles.seconds)}
        >
          {i18n.text("time.absolute.seconds")}
        </Checkbox>
      </div>
      <RangePicker
        showTime={showSeconds}
        // showTime 时 antd 默认 needConfirm，必须露出底部确定按钮才能提交 - AgentCode
        needConfirm={showSeconds}
        value={timeValue}
        format={TIME_FORMAT}
        onChange={hanldeSelectTime}
        // 日历面板必须渲染在 Content 容器内（默认挂到 body 会被 useClickAway 误判为外部点击，选开始日期即关闭整个下拉） - AgentCode
        getPopupContainer={(node) => node.parentElement}
        // 头部年份/月份是 button，mousedown 会抢走输入框焦点，RangePicker 随 blur 关闭，年份面板来不及打开 - AgentCode
        panelRender={(panel) => (
          <div
            onMouseDown={(event) => {
              const node = event.target;
              const element =
                node instanceof Element
                  ? node
                  : node instanceof Node
                    ? node.parentElement
                    : null;
              if (element?.closest("button")) {
                event.preventDefault();
              }
            }}
          >
            {panel}
          </div>
        )}
      />
    </div>
  );
};

export default AbsoluteTimePicker;

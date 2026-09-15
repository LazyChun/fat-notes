import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./FilterRangeDate.less";
import { DatePicker } from "antd";
import { filter } from "utils";
import dayjs from "dayjs";
import { SizeType } from "antd/es/config-provider/SizeContext";
const { RangePicker } = DatePicker;

interface FilterRangeDateProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterRangeDate = (props: FilterRangeDateProps) => {
  const { item, option, onUpdateValue, size } = props;

  const operator = option.operators?.find((o) => o.type === item.operator);

  const handleUpdateDates = (dates: string[]) => {
    onUpdateValue(item.id, dates.join(filter.valuesSplit()));
  };

  const [startTime, endTime] = filter.getRangeNumbers(item.value);

  const rangeWidth = useMemo(() => {
    if (operator.dateFormat === "second" || !operator.dateFormat) {
      return 320;
    }
    if (operator.dateFormat === "minute") {
      return 280;
    }
    if (operator.dateFormat === "hour") {
      return 240;
    }
    if (operator.dateFormat == "day") {
      return 220;
    }
    return 180;
  }, [operator.dateFormat]);

  return (
    <div className={classNames(styles.container)}>
      <RangePicker
        showHour={
          operator.dateFormat === "hour" ||
          operator.dateFormat === "minute" ||
          operator.dateFormat === "second" ||
          !operator.dateFormat
        }
        showMinute={
          operator.dateFormat === "minute" ||
          operator.dateFormat === "second" ||
          !operator.dateFormat
        }
        value={item.value ? [dayjs(startTime), dayjs(endTime)] : undefined}
        onChange={(_date, dateStr) => handleUpdateDates(dateStr)}
        style={{ width: rangeWidth }}
        showSecond={operator.dateFormat === "second" || !operator.dateFormat}
        showNow={true}
        size={size}
        showTime={
          ["hover", "minute", "second"].includes(operator.dateFormat) ||
          !operator.dateFormat
        }
      />
    </div>
  );
};

export default FilterRangeDate;

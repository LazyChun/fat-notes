import React from "react";
import classNames from "classnames";
import styles from "./FilterDate.less";
import { DatePicker } from "antd";
import { useI18n } from "hooks";
import dayjs from "dayjs";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterDateProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterDate = (props: FilterDateProps) => {
  const { item, option, onUpdateValue, size } = props;
  const i18n = useI18n();
  const operator = option.operators?.find((o) => o.type === item.operator);

  const hanldeDate = (date: string) => {
    onUpdateValue(item.id, date);
  };

  return (
    <div className={classNames(styles.container)}>
      <DatePicker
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
        value={item.value ? dayjs(item.value) : undefined}
        style={{ width: 164 }}
        onChange={(date, dateStr) => hanldeDate(String(dateStr))}
        showSecond={operator.dateFormat === "second" || !operator.dateFormat}
        showNow={true}
        placeholder={i18n.text("common.filter.date.placeholder")}
        size={size}
        showTime={
          ["hover", "minute", "second"].includes(operator.dateFormat) ||
          !operator.dateFormat
        }
      />
    </div>
  );
};

export default FilterDate;

import React from "react";
import classNames from "classnames";
import styles from "./FilterRangeNumber.less";
import { InputNumber } from "antd";
import { useI18n } from "hooks";
import { filter } from "utils";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterRangeNumberProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterRangeNumber = (props: FilterRangeNumberProps) => {
  const { item, onUpdateValue, size } = props;
  const i18n = useI18n();
  const [min, max] = filter.getRangeNumbers(item.value);
  const handleUpdateMin = (minValue: string) => {
    onUpdateValue(item.id, [minValue, max].join(filter.valuesSplit()));
  };
  const handleUpdateMax = (maxValue: string) => {
    onUpdateValue(item.id, [min, maxValue].join(filter.valuesSplit()));
  };
  return (
    <div className={classNames(styles.container)}>
      <InputNumber
        size={size}
        value={min}
        onChange={(v) => handleUpdateMin(v)}
        placeholder={i18n.text("common.filter.rangeNumber.start")}
        controls={false}
      />
      ~
      <InputNumber
        size={size}
        placeholder={i18n.text("common.filter.rangeNumber.end")}
        controls={false}
        value={max}
        onChange={(v) => handleUpdateMax(v)}
      />
    </div>
  );
};

export default FilterRangeNumber;

import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./FilterNumber.less";
import { InputNumber } from "antd";
import { useI18n } from "hooks";
import { useDebounceEffect, useSafeState } from "ahooks";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterNumberProps {
  placeholder?: string;
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterNumber = (props: FilterNumberProps) => {
  const { placeholder, item, option, onUpdateValue, size } = props;
  const i18n = useI18n();
  const [value, setValue] = useSafeState("");
  const handleUpdateValue = (value: string) => {
    onUpdateValue(item.id, value);
  };
  useDebounceEffect(
    () => {
      handleUpdateValue(value);
    },
    [value],
    { wait: 300 }
  );
  useEffect(() => {
    setValue(item.value);
  }, [item.value]);
  return (
    <div className={classNames(styles.container)}>
      <InputNumber
        size={size}
        controls={false}
        value={value}
        onChange={(value) => setValue(value ? String(value) : value)}
        placeholder={placeholder || i18n.text("common.filter.placeholder")}
      />
    </div>
  );
};

export default FilterNumber;

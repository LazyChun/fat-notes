import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./FilterText.less";
import { Input } from "antd";
import { useI18n } from "hooks";
import { useDebounceEffect, useSafeState } from "ahooks";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterTextProps {
  placeholder?: string;
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  // 输入框大小
  size: SizeType;
}

const FilterText = (props: FilterTextProps) => {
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
      <Input
        className={classNames(styles.textInput)}
        size={size}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder || i18n.text("common.filter.placeholder")}
      />
    </div>
  );
};

export default FilterText;

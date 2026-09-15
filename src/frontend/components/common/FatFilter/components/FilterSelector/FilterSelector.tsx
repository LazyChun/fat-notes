import React from "react";
import classNames from "classnames";
import styles from "./FilterSelector.less";
import { Select } from "antd";
import { If, Else, Then } from "react-if";
import { DynamicSelector } from "./components";
import { useI18n } from "hooks";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterSelectorProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterSelector = (props: FilterSelectorProps) => {
  const { item, option, onUpdateValue, size } = props;
  const { selectOptions, pagination } = option;
  const i18n = useI18n();
  const operator = option.operators?.find((o) => o.type === item.operator);
  const handleUpdateValue = (value: string) => {
    onUpdateValue(item.id, value);
  };
  return (
    <div className={classNames(styles.container)}>
      <If condition={!pagination}>
        <Then>
          <Select
            size={size}
            placeholder={i18n.text("common.filter.selector.placeholder")}
            value={item.value}
            onSelect={(v) => handleUpdateValue(v)}
            options={selectOptions}
          />
        </Then>
        <Else>
          <DynamicSelector
            size={size}
            option={option}
            onSelect={handleUpdateValue}
          />
        </Else>
      </If>
    </div>
  );
};

export default FilterSelector;

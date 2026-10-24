import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./FilterOperator.less";
import {
  FilterDate,
  FilterMulitSelector,
  FilterNumber,
  FilterRangeDate,
  FilterSearchText,
  FilterText,
  FilterSelector,
  FilterRangeNumber,
} from "../";
import { Switch, Case } from "react-if";
import { filter } from "utils";
import { OperatorSelector } from "components";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterOperatorProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  onUpdateItem: (item: Filter.Item) => void;
  // 输入框大小
  inputSize: SizeType;
  vars?: LogicFlow.VarItem[];
}

const FilterOperator = (props: FilterOperatorProps) => {
  const { item, option, onUpdateValue, onUpdateItem, inputSize, vars } = props;
  const options = useMemo(() => {
    const operators = option?.operators || [];
    return operators.map((operator) => {
      return {
        label: filter.getSignByType(operator.type),
        value: operator.type,
      };
    });
  }, [option?.operators?.length]);
  const selectedOperator = useMemo(() => {
    return option?.operators?.find((o) => o.type === item?.operator);
  }, [option?.operators?.length, $.toKey(item)]);
  // 更换操作符
  const handleSelectOperator = (operator: string) => {
    const newItem = { ...item, operator };
    onUpdateItem(newItem);
  };

  return (
    <div className={classNames(styles.container)}>
      <div>
        <OperatorSelector
          onSelect={handleSelectOperator}
          options={options}
          value={item.operator}
        />
      </div>
      <Switch>
        <Case condition={selectedOperator?.inputType === "text"}>
          <FilterText
            item={item}
            size={inputSize}
            option={option}
            vars={vars}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "searchText"}>
          <FilterSearchText size={inputSize} />
        </Case>
        <Case condition={selectedOperator?.inputType === "number"}>
          <FilterNumber
            item={item}
            size={inputSize}
            option={option}
            vars={vars}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "rangeNumber"}>
          <FilterRangeNumber
            item={item}
            size={inputSize}
            option={option}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "date"}>
          <FilterDate
            item={item}
            size={inputSize}
            option={option}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "rangeDate"}>
          <FilterRangeDate
            item={item}
            size={inputSize}
            option={option}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "mulitSelector"}>
          <FilterMulitSelector
            item={item}
            size={inputSize}
            option={option}
            onUpdateValue={onUpdateValue}
          />
        </Case>
        <Case condition={selectedOperator?.inputType === "selector"}>
          <FilterSelector
            item={item}
            size={inputSize}
            onUpdateValue={onUpdateValue}
            option={option}
          />
        </Case>
      </Switch>
    </div>
  );
};

export default FilterOperator;

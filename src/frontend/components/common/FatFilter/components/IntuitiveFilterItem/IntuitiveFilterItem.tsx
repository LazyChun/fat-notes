import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./IntuitiveFilterItem.less";
import { useI18n } from "hooks";
import { Space, Select, Button } from "antd";
import { filter } from "utils";
import { head } from "lodash";
import { Switch, Case, Default } from "react-if";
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
import { Icon } from "components";
import { IconType } from "enums";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface IntuitiveFilterItemProps {
  item: Filter.Item; // 过滤选项
  // 过滤选项
  options: Filter.Option[];
  // 删除过滤条件
  onRemove: (id: string) => void;
  // 更新过滤值
  onUpdateValue: (id: string, value: string) => void;
  // 更新item
  onUpdateItem: (item: Filter.Item) => void;
  // 输入框大小
  inputSize: SizeType;
  vars?: LogicFlow.VarItem[];
}

const IntuitiveFilterItem = (props: IntuitiveFilterItemProps) => {
  const { item, options, onRemove, onUpdateValue, onUpdateItem, inputSize, vars } =
    props;
  const i18n = useI18n();
  const option = options.find((o) => o.keyword === item.keyword);

  const operatorOptions = useMemo(() => {
    return (
      option?.operators?.map((operator) => {
        return {
          value: operator.type,
          label: filter.getSignByType(operator.type),
        };
      }) || [{ value: "equal", label: filter.getSignByType("equal") }]
    );
  }, [$.toKey(option)]);

  const handleSelectOperator = (operator: string) => {
    onUpdateItem({ ...item, operator });
  };

  const hanldeSelectKeyword = (keyword: string) => {
    onUpdateItem({ ...item, keyword });
  };

  const selectedOperator = useMemo(() => {
    return option?.operators?.find((o) => o.type === item?.operator);
  }, [option]);

  return (
    <div className={classNames(styles.container)}>
      <Space.Compact>
        <Select
          showSearch
          size={inputSize}
          value={item.keyword}
          placeholder={i18n.text("block.query.filter.dimension.placeholder")}
          className={classNames(styles.dimensionSelector)}
          options={options.map((o) => {
            return { value: o.keyword, label: o.label };
          })}
          onSelect={(v) => hanldeSelectKeyword(v)}
        />
        <Select
          className={classNames(styles.operator)}
          value={item.operator}
          size={inputSize}
          options={operatorOptions}
          onSelect={(v) => handleSelectOperator(v)}
        />
        <Switch>
          <Case condition={selectedOperator?.inputType === "text"}>
            <FilterText
              item={item}
              option={option}
              size={inputSize}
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
          <Default>
            <Select
              size={inputSize}
              className={styles.defaultValue}
              placeholder={i18n.text("block.query.filter.value.placeholder")}
            />
          </Default>
        </Switch>
        <div
          className={classNames(styles.button)}
          onClick={() => onRemove(item.id)}
        >
          <Icon type={IconType.TRASH} size={16} />
        </div>
      </Space.Compact>
    </div>
  );
};

export default IntuitiveFilterItem;

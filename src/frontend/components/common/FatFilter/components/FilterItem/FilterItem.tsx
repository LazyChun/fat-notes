import React from "react";
import classNames from "classnames";
import styles from "./FilterItem.less";
import { FilterOperator } from "../";
import { MinusCircleOutlined } from "@ant-design/icons";
import { Tip } from "components";
import { useI18n } from "hooks";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterItemProps {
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

const FilterItem = (props: FilterItemProps) => {
  const { item, options, onRemove, onUpdateValue, onUpdateItem, inputSize, vars } =
    props;
  const i18n = useI18n();
  const option = options.find((o) => o.keyword === item.keyword);
  return (
    <div className={classNames(styles.container)}>
      <div className={styles.label}>
        {option?.label}
        <Tip text={i18n.text("common.filter.remove.hint")}>
          <MinusCircleOutlined
            onClick={() => onRemove(item.id)}
            className={styles.closeBtn}
          />
        </Tip>
      </div>
      <FilterOperator
        item={item}
        inputSize={inputSize}
        option={option}
        onUpdateValue={onUpdateValue}
        onUpdateItem={onUpdateItem}
        vars={vars}
      />
    </div>
  );
};

export default FilterItem;

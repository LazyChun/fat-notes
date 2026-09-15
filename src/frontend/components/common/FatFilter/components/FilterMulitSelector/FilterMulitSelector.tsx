import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./FilterMulitSelector.less";
import { If, Then, Else } from "react-if";
import { MulitColsSelector, SingleColSelector } from "./components";
import { useSafeState } from "ahooks";
import { filter } from "utils";
import { isEmpty } from "lodash";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterMulitSelectorProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  size: SizeType;
}

const FilterMulitSelector = (props: FilterMulitSelectorProps) => {
  const { option, item, onUpdateValue, size } = props;
  const [displayLoading, setDisplayLoaing] = useSafeState(false);
  const [selectedItems, setSelectedItems] = useSafeState<Db.DbRow[]>([]);

  const values = useMemo(() => {
    return item.value?.split(filter.valuesSplit());
  }, [item.value]);
  // 查询已选中的items
  const queryDisplayCols = async () => {
    setDisplayLoaing(true);
    const displayParams = option.pagination.displayParams;
    const resp = await $.post<Db.DbRow[]>("app/db/displayItems", {
      ...displayParams,
      ids: (values || []).map((v) => Number(v)),
    });
    if (resp.isOk) {
      setSelectedItems(resp.data);
    } else {
      $.error(resp.message);
    }
    setDisplayLoaing(false);
  };
  useEffect(() => {
    if (!isEmpty(values) && option.pagination) {
      queryDisplayCols();
    } else {
      setSelectedItems([]);
    }
  }, [values]);

  const displayCols = option.pagination.displayCols || [];
  return (
    <div className={classNames(styles.container)}>
      <If condition={displayCols.length > 1}>
        <Then>
          <MulitColsSelector
            item={item}
            size={size}
            displayLoading={displayLoading}
            selectedItems={selectedItems}
            option={option}
            onUpdateValue={onUpdateValue}
          />
        </Then>
        <Else>
          <SingleColSelector
            item={item}
            size={size}
            selectedItems={selectedItems}
            option={option}
            displayLoading={displayLoading}
            onUpdateValue={onUpdateValue}
          />
        </Else>
      </If>
    </div>
  );
};

export default FilterMulitSelector;

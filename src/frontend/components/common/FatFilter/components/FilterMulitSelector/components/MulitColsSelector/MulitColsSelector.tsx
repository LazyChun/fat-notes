import React, { useMemo } from "react";
import styles from "./MulitColsSelector.less";
import { useSafeState } from "ahooks";
import { Select } from "antd";
import { head } from "lodash";
import { filter } from "utils";
import { QueryOptions } from "./components";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface MulitColsSelectorProps {
  item: Filter.Item;
  option: Filter.Option;
  onUpdateValue: (id: string, value: string) => void;
  selectedItems?: Db.DbRow[];
  displayLoading?: boolean;
  size: SizeType;
}

const MulitColsSelector = (props: MulitColsSelectorProps) => {
  const { item, option, onUpdateValue, selectedItems, displayLoading, size } =
    props;

  // 打开选择器
  const [open, setOpen] = useSafeState(false);
  const itemKey = option.pagination?.rowKey || "ID";
  const displayKey = head(option.pagination?.displayCols)?.dataIndex;
  const placeholder = option.pagination?.searchPlaceholder;
  const values = useMemo(() => {
    return selectedItems.map((item) => item[itemKey]);
  }, [item.value, selectedItems]);

  const onSelect = (values: string[]) => {
    onUpdateValue(item.id, values.join(filter.valuesSplit()));
    setOpen(false);
  };
  const onClear = () => {
    onUpdateValue(item.id, undefined);
  };

  const onDeleteSelect = (value: number | string | boolean) => {
    const filterItems = selectedItems.filter((item) => item[itemKey] !== value);
    onUpdateValue(
      item.id,
      filterItems.map((item) => item[itemKey]).join(filter.valuesSplit())
    );
  };
  return (
    <>
      <Select
        open={open}
        value={values}
        size={size}
        onOpenChange={(open) => {
          setOpen(open);
        }}
        mode={"multiple"}
        className={styles.container}
        options={selectedItems.map((item) => ({
          value: item[itemKey],
          label: item[displayKey],
        }))}
        showSearch={false}
        allowClear={true}
        popupMatchSelectWidth={false}
        placeholder={placeholder}
        classNames={{ popup: { root: styles.popupWrap } }}
        loading={displayLoading}
        onDeselect={(value) => {
          onDeleteSelect(value);
        }}
        onClear={onClear}
        popupRender={() => (
          <>
            <QueryOptions
              item={item}
              selectedItems={selectedItems}
              option={option}
              onCancel={() => setOpen(false)}
              onConfirm={onSelect}
            />
          </>
        )}
      ></Select>
    </>
  );
};

export default MulitColsSelector;

import React from "react";
import styles from "./OptionList.less";
import { Spin, Checkbox } from "antd";
import { debounce, get } from "lodash";
import { useEffect, UIEvent, Key, useMemo } from "react";
import { OptionItem } from "../../../";

interface OptionListProps {
  // 加载状态
  loading?: boolean;
  // 查询文本
  searchText?: string;
  // 查找更多
  onFetchMore?: () => void;
  // 数据项目
  items: Db.DbRow[];
  itemKey: string;
  // 展示值的key
  displayKey: string;
  selectedValues: string[];
  onSelect?: (value?: string, checked?: boolean) => void;
}

const OptionList = (props: OptionListProps) => {
  const {
    loading,
    onFetchMore,
    items,
    searchText,
    itemKey,
    displayKey,
    selectedValues,
    onSelect,
  } = props;
  // 滚动加载
  const handleScroll = debounce((e: UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const rmHeight = target.scrollHeight - target.scrollTop;
    const clHeight = target.clientHeight;

    if (rmHeight - 20 <= clHeight) {
      onFetchMore?.();
    }
  }, 100);
  return (
    <Spin spinning={loading}>
      <div className={styles.container} onScroll={handleScroll}>
        <Checkbox.Group className={styles.checkGroup} value={selectedValues}>
          {items.map((item, index) => {
            const value = get(item, itemKey) || "";
            const label = get(item, displayKey) || "--";
            return (
              <OptionItem
                key={index}
                onSelect={onSelect}
                option={{ value: String(value), label: String(label) }}
                searchText={searchText}
              />
            );
          })}
        </Checkbox.Group>
      </div>
    </Spin>
  );
};

export default OptionList;

import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./QueryOptions.less";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { Input, Button } from "antd";
import { debounce, isEmpty, uniqBy, get } from "lodash";
import { useDropdownFetch } from "hooks";
import { OptionsTable } from "./components";

interface QueryOptionsProps {
  item: Filter.Item;
  option: Filter.Option;
  // 取消输入
  onCancel?: () => void;
  // 确定按钮
  onConfirm?: (itemKeys: string[]) => void;
  selectedItems?: Db.DbRow[];
}

const QueryOptions = (props: QueryOptionsProps) => {
  const { onCancel, onConfirm, item, option, selectedItems } = props;
  const i18n = useI18n();
  const pagination = option.pagination;
  const displayCols = pagination.displayCols || [];
  const itemKey = pagination?.rowKey || "ID";
  // 选中的值
  const [selectedValues, setSelectedValues] = useSafeState<string[]>([]);
  // 搜索字段
  const [searchText, setSearchText] = useSafeState<string>("");
  // 查询
  const handleSearch = (value: string) => {
    setSearchText(value);
  };

  const { items, refresh, fetchMore, loadingOver, loading } =
    useDropdownFetch<Db.DbRow>({
      url: pagination.queryUrl,
      pageSize: 10,
      params: {
        searchText,
        cols: displayCols.map((item) => item.dataIndex),
        ...pagination?.queryParams,
      },
    });

  // 合并后的全items
  const totalItems = useMemo(() => {
    let finalItems: Db.DbRow[] = uniqBy([...selectedItems, ...items], itemKey);
    if (isEmpty(displayCols)) {
      return finalItems;
    }
    const lastItems = finalItems.filter((item) => {
      if (!searchText) {
        return true;
      }
      return displayCols.find((col) => {
        const colValue = get(item, col.dataIndex);
        if (!colValue) {
          return false;
        }
        return (
          String(colValue)
            .toLowerCase()
            .indexOf(searchText?.trim()?.toLowerCase() || "") >= 0
        );
      });
    });
    return lastItems;
  }, [selectedItems, displayCols, searchText, items]);

  // 确认按钮
  const handleSave = () => {
    onConfirm?.(selectedValues);
  };

  useEffect(() => {
    setSelectedValues(selectedItems.map((item) => String(item[itemKey])));
  }, [selectedItems]);

  return (
    <div className={classNames(styles.container)}>
      <Input.Search
        size={"small"}
        allowClear
        value={searchText}
        onChange={debounce((e) => handleSearch(e.target.value?.trim()), 500)}
        placeholder={i18n.text("common.filter.entity.searchText.placeholder")}
      />
      <OptionsTable
        onFetchMore={fetchMore}
        selectedValues={selectedValues}
        searchText={searchText}
        onSelect={setSelectedValues}
        items={totalItems}
        itemKey={itemKey}
        loading={loading}
        displayCols={displayCols}
      />

      <div className={styles.footer}>
        <Button
          disabled={isEmpty(selectedValues)}
          type={"primary"}
          size={"small"}
          onClick={() => handleSave()}
        >
          {i18n.text("common.ok")}
        </Button>
        <Button size={"small"} onClick={() => onCancel?.()}>
          {i18n.text("common.cancel")}
        </Button>
      </div>
    </div>
  );
};

export default QueryOptions;

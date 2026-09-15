import React, { Key, useEffect, useMemo } from "react";
import { useDebounceEffect, useSafeState } from "ahooks";
import { useDropdownFetch, useI18n } from "hooks";
import { get, isEmpty, uniqBy, debounce, isBoolean } from "lodash";
import classNames from "classnames";
import styles from "./QueryOptions.less";
import { Input, Button } from "antd";
import { OptionsTable, OptionsList } from "./components";
import { If, Then, Else } from "react-if";

interface QueryOptionsProps {
  // 取消输入
  onCancel?: () => void;
  // 确定按钮
  onConfirm?: (itemKeys: Key[], items: Db.DbRow[]) => void;
  selectedItems?: Db.DbRow[];
  rowKey: string;
  single?: boolean;
  dbId: string;
  dbTableId: string;
  displayCols: Db.DbColumn[];
}

const QueryOptions = (props: QueryOptionsProps) => {
  const {
    onCancel,
    onConfirm,
    selectedItems,
    displayCols,
    rowKey,
    single,
    dbId,
    dbTableId,
  } = props;
  // 选中的值
  const [selectedValues, setSelectedValues] = useSafeState<Key[]>([]);
  // 搜索字段
  const [searchText, setSearchText] = useSafeState<string>("");
  const [searchValue, setSearchValue] = useSafeState("");
  // 查询
  const handleSearch = (value: string) => {
    setSearchText(value);
  };

  const i18n = useI18n();

  const { items, refresh, fetchMore, loadingOver, loading } =
    useDropdownFetch<Db.DbRow>({
      url: "app/db/querySelectOptions",
      pageSize: 10,
      params: {
        dbId,
        dbTableId,
        searchText: searchValue,
        cols: displayCols.map((col) => col.name),
      },
    });

  // 合并后的全items
  const totalItems = useMemo(() => {
    let finalItems: Db.DbRow[] = uniqBy([...selectedItems, ...items], rowKey);
    if (isEmpty(displayCols)) {
      return finalItems;
    }
    const lastItems = finalItems.filter((item) => {
      if (!searchText) {
        return true;
      }
      return displayCols.find((col) => {
        const colValue = get(item, col.name);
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
    onConfirm?.(
      selectedValues,
      totalItems.filter((item) => {
        const value = item[rowKey];
        if (isBoolean(value)) {
          return false;
        }
        return selectedValues.includes(value);
      })
    );
  };

  useDebounceEffect(
    () => {
      setSearchValue(searchText);
    },
    [searchText],
    { wait: 500 }
  );

  useEffect(() => {
    setSelectedValues(selectedItems.map((item) => String(item[rowKey])));
  }, [selectedItems]);

  return (
    <div className={classNames(styles.container)}>
      <Input.Search
        size={"small"}
        allowClear
        value={searchText}
        onChange={(e) => handleSearch(e.target.value?.trim())}
        placeholder={i18n.text("common.filter.entity.searchText.placeholder")}
      />
      <If condition={displayCols?.length === 1}>
        <Then>
          <OptionsList
            onFetchMore={fetchMore}
            selectedValues={selectedValues}
            searchText={searchText}
            onSelect={setSelectedValues}
            items={totalItems}
            single={single}
            itemKey={rowKey}
            loading={loading}
            displayCols={displayCols}
          />
        </Then>
        <Else>
          <OptionsTable
            onFetchMore={fetchMore}
            selectedValues={selectedValues}
            searchText={searchText}
            onSelect={setSelectedValues}
            items={totalItems}
            single={single}
            itemKey={rowKey}
            loading={loading}
            displayCols={displayCols}
          />
        </Else>
      </If>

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

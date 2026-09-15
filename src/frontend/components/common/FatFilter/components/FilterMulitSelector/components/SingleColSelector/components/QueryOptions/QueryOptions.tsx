import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./QueryOptions.less";
import { Input, Button } from "antd";
import { useSafeState } from "ahooks";
import { debounce, get, head, isEmpty, uniq, uniqBy } from "lodash";
import { If, Else, Then } from "react-if";
import { useDropdownFetch } from "hooks";
import { OptionList } from "./components";
import { useI18n } from "hooks";
import { EmptyHint } from "../";

interface QueryOptionsProps {
  item: Filter.Item;
  option: Filter.Option;
  selectedItems?: Db.DbRow[];
  // 取消输入
  onCancel?: () => void;
  // 确定按钮
  onConfirm?: (itemKeys: string[], items: Db.DbRow[]) => void;
}

const QueryOptions = (props: QueryOptionsProps) => {
  const { option, item, selectedItems = [], onCancel, onConfirm } = props;
  const pagination = option.pagination;
  const displayCols = pagination.displayCols || [];
  const itemKey = pagination?.rowKey || "ID";
  const i18n = useI18n();
  // 搜索字段
  const [searchText, setSearchText] = useSafeState<string>("");
  // 选中的值
  const [selectedValues, setSelectedValues] = useSafeState<string[]>([]);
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
    onConfirm?.(
      selectedValues,
      totalItems.filter((item) =>
        selectedValues.includes(String(item[itemKey]))
      )
    );
  };

  useEffect(() => {
    setSelectedValues(selectedItems.map((item) => String(item[itemKey])));
  }, [selectedItems]);

  // 选中维度
  const handleSelect = (value?: string, checked?: boolean) => {
    if (checked) {
      const newSelectedValues = uniq([...selectedValues, value]).map(
        (item) => item || ""
      );
      setSelectedValues(newSelectedValues);
    } else {
      const newSelectedValues = selectedValues.filter((item) => item !== value);
      setSelectedValues(newSelectedValues);
    }
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={styles.inputSearch}>
        <Input.Search
          allowClear={true}
          maxLength={100}
          size={"small"}
          placeholder={i18n.text("common.filter.entity.searchText.placeholder")}
          onChange={debounce((e) => handleSearch(e.target.value?.trim()), 500)}
        />
      </div>
      <If condition={totalItems.length}>
        <Then>
          <OptionList
            loading={loading && !loadingOver}
            onFetchMore={fetchMore}
            itemKey={itemKey}
            searchText={searchText}
            displayKey={head(displayCols)?.dataIndex}
            items={totalItems}
            onSelect={handleSelect}
            selectedValues={selectedValues}
          />
          <div className={styles.btnDiv}>
            <Button
              size="small"
              disabled={isEmpty(selectedValues)}
              type="primary"
              onClick={() => handleSave()}
            >
              {i18n.text("common.ok")}
            </Button>
            <Button size="small" onClick={() => onCancel?.()}>
              {i18n.text("common.cancel")}
            </Button>
          </div>
        </Then>
        <Else>
          <EmptyHint loading={loading} />
        </Else>
      </If>
    </div>
  );
};

export default QueryOptions;

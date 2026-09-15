import React, { Key, UIEvent, useMemo } from "react";
import styles from "./OptionsTable.less";
import { EllipsisText, HighLightText } from "components";
import { Table } from "antd";
import { debounce } from "lodash";

interface OptionsTableProps {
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
  displayCols: Db.DbColumn[];
  single?: boolean;
  selectedValues: Key[];
  onSelect?: (values: Key[]) => void;
}

const OptionsTable = (props: OptionsTableProps) => {
  const {
    loading,
    onFetchMore,
    items,
    searchText,
    itemKey,
    displayCols = [],
    single,
    selectedValues,
    onSelect,
  } = props;
  // 活动查询
  const handleScroll = debounce((e: UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    if (target.classList.contains("ant-table-body")) {
      const rmHeight = target.scrollHeight - target.scrollTop;
      const clHeight = target.clientHeight;

      if (rmHeight - 20 <= clHeight) {
        onFetchMore();
      }
    }
  }, 100);
  // 选择单项
  const handleChange = (selectedRowKeys: Key[]) => {
    if (single && selectedRowKeys.length >= 2) {
      const newRowKey = selectedRowKeys.find(
        (key) => !selectedValues.includes(key),
      );
      if (newRowKey) {
        onSelect?.([newRowKey]);
      } else {
        onSelect?.([]);
      }
    } else {
      onSelect?.(selectedRowKeys.map((item) => String(item)));
    }
  };

  const tKey = useMemo(() => {
    return "KEY" + Math.random();
  }, []);

  return (
    <div className={styles.container}>
      <Table
        rowKey={tKey}
        size={"small"}
        columns={displayCols.map((item) => {
          return {
            dataIndex: item.name,
            key: item.name,
            title: item.name,
            ellipsis: { showTitle: false },
            className: styles.column,
            render: (text) =>
              text ? (
                <EllipsisText title={text}>
                  <HighLightText searchText={searchText}>
                    {String(text)}
                  </HighLightText>
                </EllipsisText>
              ) : (
                "--"
              ),
          };
        })}
        onScroll={handleScroll}
        rowSelection={{
          type: "checkbox",
          hideSelectAll: true,
          onChange: handleChange,
          fixed: true,
          columnWidth: 40,
          selectedRowKeys: selectedValues,
        }}
        virtual
        scroll={{ x: "max-content" }}
        dataSource={items.map((item) => ({
          ...item,
          [tKey]: String(item[itemKey]),
        }))}
        pagination={false}
        loading={loading}
      />
    </div>
  );
};

export default OptionsTable;

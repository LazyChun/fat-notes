import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./BaseTable.less";
import { useI18n, usePaginationItems } from "hooks";
import { FatTable } from "components";
import { useSafeState } from "ahooks";
import { ColActions, RowActions } from "../../../../common";
import type { TableColumnsType } from "antd";
import { ColTitle } from "./components";
import { useAppSelector } from "reducers/store";
import { BaseActions } from "../index";

interface BaseTableProps {
  dsTable: Db.DbsTable;
  dsInfo: Db.DbSourceItem;
  filterItems: Filter.Item[];
  onEditDsCol: (dsCol: Db.DbsColumn) => void;
}

const BaseTable = (props: BaseTableProps) => {
  const { dsInfo, dsTable, filterItems, onEditDsCol } = props;
  // 国际化
  const i18n = useI18n();
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find((item) => item.id === dsInfo.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable.dbTableId);
  const dsColumns = dsTable?.columns || [];
  const [selectedKeys, setSelectedKeys] = useSafeState([]);
  const { items, loading, pagination, count, onPage, onPageSize, onQuery } =
    usePaginationItems({
      url: "app/db/queryDbTableData",
      params: {
        dbId: dsInfo.dbId,
        dbTableId: dsTable.dbTableId,
        items: filterItems,
      },
    });

  // 列
  const cols = useMemo(() => {
    const columns: TableColumnsType<Db.DbRow> = dsColumns.map((item) => {
      const dbCol = dbTable?.columns?.find((c) => c.id === item.dbColumnId);
      if (!dbCol) {
        return null;
      }
      return {
        key: item.id,
        dataIndex: dbCol?.name,
        title: (
          <ColTitle tableId={dsTable.id} onEditCol={onEditDsCol} col={item} />
        ),
      };
    });
    return [
      ...columns,
      {
        title: () => (
          <ColActions
            dsInfo={dsInfo}
            dsTable={dsTable}
            onAdd={
              () => {}
              // setEditCol({ id: "new", name: "", dataType: "string" })
            }
          />
        ),
        dataIndex: "actions",
        style: { flex: 1 },
        fixed: "right",
        render: (_, record) => (
          <RowActions
            onQuery={onQuery}
            dbItem={dbItem}
            dbTable={dbTable}
            row={record}
            hideAdd={true}
          />
        ),
      },
    ] as TableColumnsType<Db.DbRow>;
  }, [$.toKey(dsColumns, pagination)]);
  const handlePaginationChange = (page: number, pageSize: number) => {
    onPage(page);
    onPageSize(pageSize);
  };
  return (
    <div className={classNames(styles.container)}>
      <BaseActions
        dsItem={dsInfo}
        dsTable={dsTable}
        onQuery={onQuery}
        items={items}
        selectedKeys={selectedKeys}
      />
      <FatTable<Db.DbRow>
        loading={loading}
        columns={cols}
        rowSelection={{
          type: "checkbox",
          selectedRowKeys: selectedKeys,
          onChange: setSelectedKeys,
          columnWidth: 48,
        }}
        pagination={{
          total: count,
          pageSize: pagination.pageSize,
          current: pagination.page,
          pageSizeOptions: ["5", "10", "20", "50", "100", "500", "1000"],
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: handlePaginationChange,
        }}
        rowSortable={false}
        dataSource={items.map((row) => ({ ...row, key: row.id }))}
        bordered
      />
    </div>
  );
};

export default BaseTable;

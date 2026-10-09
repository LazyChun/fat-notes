import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./FatSqlTable.less";
import { FatTable, FatFilter } from "components";
import { useI18n, usePaginationItems } from "hooks";
import { AddRowData } from "../";
import type { TableColumnsType } from "antd";
import { ColActions, RowActions } from "../../../common";
import { useSafeState } from "ahooks";
import { isEmpty } from "lodash";
import { EditColumnModal, ColTitle, FatSqlActions, DbValue } from "../";
import { dbSource, ds } from "utils";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onSortRows } from "reducers/frame/dbRowsSlice";

interface FatSqlTableProps {
  dsTable: Db.DbsTable;
  dsInfo: Db.DbSourceItem;
}

const FatSqlTable = (props: FatSqlTableProps) => {
  const i18n = useI18n();
  const { dsTable, dsInfo } = props;
  const dsColumns = dsTable?.columns || [];
  const [editCol, setEditCol] = useSafeState<Db.DbsColumn>();
  const [filterItems, setFilterItems] = useSafeState<Filter.Item[]>([]);
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find((item) => item.id === dsInfo.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable.dbTableId);
  const dispatch = useAppDispatch();
  // 批量选项
  const [selectedKeys, setSelectedKeys] = useSafeState([]);
  const {
    items,
    loading,
    pagination,
    count,
    onPage,
    onPageSize,
    onQuery,
    onSortItems,
  } = usePaginationItems({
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
        title: () => (
          <ColTitle tableId={dsTable.id} onEditCol={setEditCol} col={item} />
        ),
        render: (value, record) => {
          return (
            <DbValue
              col={dbCol}
              dbItem={dbItem}
              dbTable={dbTable}
              value={value}
              onQuery={onQuery}
              record={record}
            />
          );
        },
      };
    });
    return [
      ...columns.filter((item) => item),
      {
        title: () => (
          <ColActions
            dsInfo={dsInfo}
            dsTable={dsTable}
            onAdd={() =>
              setEditCol({
                id: "new",
                name: "",
                dbColumnId: "new",
                colType: "dimension",
              })
            }
          />
        ),
        dataIndex: "actions",
        style: { flex: 1 },
        fixed: "right",
        render: (_, record) => (
          <RowActions
            dbItem={dbItem}
            dbTable={dbTable}
            row={record}
            onQuery={onQuery}
          />
        ),
      },
    ] as TableColumnsType<Db.DbRow>;
  }, [$.toKey(dsColumns, dbTable, pagination)]);

  const dsFilterOptions = useMemo(() => {
    return ds.getDsFilterOptionsByCols(
      dsColumns,
      dsInfo.dbId,
      dsTable.dbTableId,
      i18n.text,
      dbItems
    );
  }, [dsColumns, i18n.locale, dbItems]);

  const handlePaginationChange = (page: number, pageSize: number) => {
    onPage(page);
    onPageSize(pageSize);
  };

  // 展示下部行添加按钮
  const showBottomAdd = useMemo(() => {
    if (pagination) {
      if (pagination.pageSize > count) {
        return false;
      }
    }
    return true;
  }, [count, $.toKey(pagination)]);

  // 排序
  const handleSortRows = (
    values: {
      moveRowId: number;
      targetRowId: number;
      position: string;
    },
    sortRows: Db.DbRow[]
  ) => {
    onSortItems(sortRows);
    dispatch(onSortRows({ ...values, dbId: dbItem.id, dbTableId: dbTable.id }));
  };

  return (
    <div className={classNames(styles.container)}>
      <FatFilter
        onUpdateItems={setFilterItems}
        options={dsFilterOptions}
        // options={[
        //   {
        //     keyword: "good",
        //     label: "Good",
        //     operators: [
        //       { type: "equal", inputType: "text" },
        //       { type: "largerThan", inputType: "rangeNumber" },
        //       { type: "lessThan", inputType: "selector" },
        //       { type: "contain", inputType: "mulitSelector" },
        //       { type: "notContain", inputType: "rangeDate" },
        //       { type: "notEqual", inputType: "searchText" },
        //       { type: "largerThanEqual", inputType: "date" },
        //       { type: "lessThanEqual", inputType: "number" },
        //     ],
        //     selectOptions: [
        //       { value: "g1", label: "Good1" },
        //       { value: "g2", label: "Good2" },
        //     ],
        //   },
        //   {
        //     keyword: "goo2",
        //     operators: [
        //       { type: "equal", inputType: "text" },
        //       { type: "largerThan", inputType: "rangeNumber" },
        //       { type: "lessThan", inputType: "selector" },
        //       { type: "contain", inputType: "mulitSelector" },
        //       { type: "notContain", inputType: "rangeDate" },
        //       { type: "notEqual", inputType: "searchText" },
        //       { type: "largerThanEqual", inputType: "date" },
        //       { type: "lessThanEqual", inputType: "number" },
        //       { type: "between", inputType: "rangeNumber" },
        //     ],
        //     label: "Go2",
        //     selectOptions: [
        //       { value: "3", label: "G2" },
        //       { value: "2", label: "G3" },
        //     ],
        //   },
        //   {
        //     keyword: "goo3",
        //     operators: [
        //       { type: "equal", inputType: "text" },
        //       { type: "largerThan", inputType: "rangeNumber" },
        //       { type: "lessThan", inputType: "selector" },
        //       { type: "contain", inputType: "mulitSelector" },
        //       { type: "notContain", inputType: "rangeDate" },
        //       { type: "notEqual", inputType: "searchText" },
        //       { type: "largerThanEqual", inputType: "date" },
        //       { type: "lessThanEqual", inputType: "number" },
        //     ],
        //     label: "Go3",
        //     selectOptions: [
        //       { value: "3", label: "G2" },
        //       { value: "2", label: "G3" },
        //     ],
        //   },
        // ]}
        items={filterItems}
      />
      <FatSqlActions
        dsItem={dsInfo}
        dsTable={dsTable}
        items={items}
        selectedKeys={selectedKeys}
        onQuery={onQuery}
      />
      <FatTable<Db.DbRow>
        sortable={!isEmpty(dsTable.columns)}
        className={classNames(styles.table)}
        rowSortTitle={i18n.text("common.sort")}
        rowSortable
        pagination={{
          total: count,
          pageSize: pagination.pageSize,
          current: pagination.page,
          pageSizeOptions: ["5", "10", "20", "50", "100", "500", "1000"],
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: handlePaginationChange,
        }}
        loading={loading}
        //   resizable={false}
        columns={cols}
        rowSelection={{
          type: "checkbox",
          selectedRowKeys: selectedKeys,
          onChange: setSelectedKeys,
          columnWidth: 48,
        }}
        dataSource={items.map((row, index) => ({
          ...row,
          // 主键为空时不能把 null 交给表格排序，否则 dnd-kit 会抛错
          key: row.ID ?? `row_${index}`,
        }))}
        onRowSortEnd={(sortRows, info) => {
          handleSortRows(
            {
              moveRowId: Number(info.moveRowKey),
              targetRowId: Number(info.targetRowKey),
              position: info.targetPositon,
            },
            sortRows
          );
        }}
        bordered
        summary={showBottomAdd ? () => <AddRowData /> : undefined}
      />
      <EditColumnModal
        open={!!editCol}
        onClose={() => setEditCol(undefined)}
        editItem={editCol}
        dsTableId={dsTable?.id}
      />
    </div>
  );
};

export default FatSqlTable;

import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./FatSqlTable.less";
import { FatTable } from "components";
import { useI18n } from "hooks";
import type { TableColumnsType } from "antd";
import { ColActions } from "../../../common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onSyncDbTable } from "reducers/frame/dbSlice";
import {
  onQueryTableData,
  onSortRows,
  onSortOriginRows,
  onSelectRows,
  onPaginationChange,
  onClearData,
} from "reducers/frame/dbRowsSlice";
import { useSafeState } from "ahooks";
import { ColTitle, EditColumnModal, DbValue } from "../";
import { FatSqlActions, FatSqlRowActions } from "./components";

interface FatSqlTableProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const FatSqlTable = (props: FatSqlTableProps) => {
  // 国际化
  const i18n = useI18n();
  const { dbTable, dbItem } = props;
  const dbColumns = dbTable?.columns || [];
  const hideCols = dbTable?.dbHiddenColumns || [];
  const dbRows = useAppSelector((state) => state.dbRows);
  const { rows, pagination, total, selectedKeys } = dbRows;
  const dispatch = useAppDispatch();
  const [editCol, setEditCol] = useSafeState<Db.DbColumn>();
  // 数据加载状态
  const [loading, setLoading] = useSafeState(false);
  const initQuery = async () => {
    setLoading(true);
    // 同步数据表
    await dispatch(onSyncDbTable({ id: dbTable.id, dbId: dbItem.id }));
    // 查询数据
    await dispatch(
      onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id })
    );
    setLoading(false);
  };
  useEffect(() => {
    initQuery();
  }, [dbTable.id]);

  // 勾选
  const handleSelect = (keys: string[]) => {
    dispatch(onSelectRows(keys));
  };

  const handlePaginationChange = (page: number, pageSize: number) => {
    dispatch(onPaginationChange({ page, pageSize }));
    // 查询数据
    dispatch(onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id }));
  };

  // 排序
  const handleSortRows = (
    values: {
      moveRowId: number;
      targetRowId: number;
      position: string;
    },
    sortRows: Db.DbRow[]
  ) => {
    dispatch(onSortOriginRows(sortRows));
    dispatch(onSortRows({ ...values, dbId: dbItem.id, dbTableId: dbTable.id }));
  };

  // 列
  const cols = useMemo(() => {
    const columns: TableColumnsType<Db.DbRow> = dbColumns
      .filter((item) => !hideCols.includes(item.id))
      .map((item) => {
        return {
          key: item.id,
          dataIndex: item.name,
          width: item.name === "ID" ? 80 : undefined,
          title: (
            <ColTitle
              dbId={dbItem.id}
              tableId={dbTable.id}
              onEditCol={setEditCol}
              col={item}
            />
          ),
          render: (value, record) => {
            return (
              <DbValue
                col={item}
                dbItem={dbItem}
                dbTable={dbTable}
                value={value}
                record={record}
              />
            );
          },
        };
      });
    return [
      ...columns,
      {
        key: "colActions",
        title: () => (
          <ColActions
            onAdd={() =>
              setEditCol({ id: "new", name: "", dataType: "string" })
            }
          />
        ),
        dataIndex: "actions",
        style: { flex: 1 },
        fixed: "right",
        render: (_, record) => (
          <FatSqlRowActions dbItem={dbItem} dbTable={dbTable} row={record} />
        ),
      },
    ] as TableColumnsType<Db.DbRow>;
  }, [dbColumns, hideCols]);

  useEffect(() => {
    dispatch(onClearData({}));
  }, [dbTable.id]);

  return (
    <div className={classNames(styles.container)}>
      <FatSqlActions dbItem={dbItem} dbTable={dbTable} />
      <FatTable<Db.DbRow>
        key={dbTable.id}
        className={classNames(styles.table)}
        rowSortable
        //resizable={false}
        loading={loading}
        pagination={{
          pageSize: pagination.pageSize,
          total: total,
          pageSizeOptions: ["5", "10", "20", "50", "100", "500", "1000"],
          showSizeChanger: true,
          showQuickJumper: true,
          current: pagination.page,
          onChange: handlePaginationChange,
        }}
        columns={cols}
        bordered
        rowSelection={{
          type: "checkbox",
          selectedRowKeys: selectedKeys,
          onChange: handleSelect,
          columnWidth: 48,
        }}
        dataSource={rows.map((row, index) => ({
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
        rowSortTitle={i18n.text("common.sort")}
      ></FatTable>
      <EditColumnModal
        open={!!editCol}
        onClose={() => setEditCol(undefined)}
        editItem={editCol}
        dbItem={dbItem}
        dbTable={dbTable}
      />
    </div>
  );
};

export default FatSqlTable;

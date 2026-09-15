import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./MySqlTable.less";
import { MySqlActions } from "./components";
import { FatTable } from "components";
import { useSafeState } from "ahooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onQueryTableData,
  onSelectRows,
  onPaginationChange,
  onClearData,
} from "reducers/frame/dbRowsSlice";
import { TableColumnsType } from "antd";
import { useDbEntityRows, useI18n } from "hooks";
import { DbValue, ColTitle } from "../../../common";
import { EditStaticColumnModal } from "../../../common";

interface MySqlTableProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

// Mysql列表
const MySqlTable = (props: MySqlTableProps) => {
  const { dbTable, dbItem } = props;
  const dbColumns = dbTable?.columns || [];
  const hideCols = dbTable?.dbHiddenColumns || [];
  const dbRows = useAppSelector((state) => state.dbRows);
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { rows, pagination, total, selectedKeys } = dbRows;
  // 数据加载状态
  const [loading, setLoading] = useSafeState(false);
  const [editCol, setEditCol] = useSafeState<Db.DbColumn>();
  // 勾选
  const handleSelect = (keys: string[]) => {
    dispatch(onSelectRows(keys));
  };
  const handlePaginationChange = (page: number, pageSize: number) => {
    dispatch(onPaginationChange({ page, pageSize }));
    // 查询数据
    dispatch(onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id }));
  };

  const initQuery = async () => {
    setLoading(true);
    // 查询数据
    await dispatch(
      onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id })
    );
    setLoading(false);
  };

  useEffect(() => {
    initQuery();
  }, [dbTable.id]);

  useEffect(() => {
    dispatch(onClearData({}));
  }, [dbTable.id]);
  const primaryCol = dbColumns.find((item) => item.primary);
  const { refreshTrigger, getColRows } = useDbEntityRows({
    columns: dbColumns,
    data: rows,
  });
  // 列
  const cols = useMemo(() => {
    const columns: TableColumnsType<Db.DbRow> = dbColumns
      .filter((item) => !hideCols.includes(item.id))
      .map((item) => {
        return {
          key: item.id,
          dataIndex: item.name,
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
                idKey={primaryCol.name}
                col={item}
                dbItem={dbItem}
                colRows={getColRows(item.id)}
                dbTable={dbTable}
                value={value}
                record={record}
              />
            );
          },
        };
      });
    return [...columns];
  }, [dbColumns, hideCols, refreshTrigger]);

  return (
    <div className={classNames(styles.container)}>
      <MySqlActions dbItem={dbItem} dbTable={dbTable} />
      <FatTable<Db.DbRow>
        key={dbTable.id}
        className={classNames(styles.table)}
        rowSortable={false}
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
        dataSource={rows.map((row) => ({
          ...row,
          key: row[primaryCol?.name || "id"],
        }))}
      ></FatTable>
      <EditStaticColumnModal
        open={!!editCol}
        onClose={() => setEditCol(undefined)}
        editItem={editCol}
        dbItem={dbItem}
        dbTable={dbTable}
      />
    </div>
  );
};

export default MySqlTable;

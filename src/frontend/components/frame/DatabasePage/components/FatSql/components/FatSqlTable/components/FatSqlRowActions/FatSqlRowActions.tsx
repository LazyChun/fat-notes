import React from "react";
import { RowActions } from "../../../../../common";
import { useAppDispatch } from "reducers/store";
import { onDeleteRows, onAddRows } from "reducers/frame/dbRowsSlice";
import { dbSource } from "utils";

interface FatSqlRowActionsProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  row: Db.DbRow;
}

const FatSqlRowActions = (props: FatSqlRowActionsProps) => {
  const { dbItem, dbTable, row } = props;
  const dispatch = useAppDispatch();
  // 删除行
  const handleDelete = () => {
    dispatch(
      onDeleteRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        ids: [Number(row.ID)],
      })
    );
  };
  // 添加行
  const hanldeAdd = () => {
    const newRow = dbSource.getFatsqlDefaultRow(dbTable.columns);
    dispatch(
      onAddRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        insertType: "after",
        targetRowId: row ? Number(row.ID) : undefined,
        newItems: [newRow],
      })
    );
  };
  return <RowActions onAdd={hanldeAdd} onRemove={handleDelete} />;
};

export default FatSqlRowActions;

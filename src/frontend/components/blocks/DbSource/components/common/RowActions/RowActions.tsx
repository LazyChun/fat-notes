import React from "react";
import classNames from "classnames";
import styles from "./RowActions.less";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { useAppDispatch } from "reducers/store";
import { onDeleteRows, onAddRows } from "reducers/frame/dbRowsSlice";
import { dbSource } from "utils";
import { When } from "react-if";

interface RowActionsProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  row: Db.DbRow;
  onQuery: () => void;
  hideAdd?: boolean;
}

const RowActions = (props: RowActionsProps) => {
  const { dbItem, dbTable, row, onQuery, hideAdd } = props;
  const dispatch = useAppDispatch();
  // 删除行
  const handleDelete = async () => {
    await dispatch(
      onDeleteRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        ids: [Number(row.ID)],
      })
    );
    onQuery();
  };
  // 添加行
  const hanldeAdd = async () => {
    const newRow = dbSource.getFatsqlDefaultRow(dbTable.columns);
    await dispatch(
      onAddRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        insertType: "after",
        targetRowId: row ? Number(row.ID) : undefined,
        newItems: [newRow],
      })
    );
    onQuery();
  };
  return (
    <div className={classNames(styles.container, "dbS_rowActions")}>
      <div onClick={() => handleDelete()} className={styles.icon}>
        <MinusCircleOutlined />
      </div>
      <When condition={!hideAdd}>
        <div onClick={() => hanldeAdd()} className={styles.icon}>
          <PlusCircleOutlined />
        </div>
      </When>
    </div>
  );
};

export default RowActions;

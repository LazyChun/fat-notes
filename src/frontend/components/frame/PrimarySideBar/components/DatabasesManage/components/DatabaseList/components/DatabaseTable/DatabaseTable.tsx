import React from "react";
import classNames from "classnames";
import styles from "./DatabaseTable.less";
import { useI18n } from "hooks";
import { EllipsisText, Tip, Icon } from "components";
import { IconType } from "enums";
import { Space } from "antd";
import { useAppDispatch } from "reducers/store";
import { onEditDbTable, onDeleteDbTable } from "reducers/frame/dbSlice";

interface DatabaseTableProps {
  table: Db.DbTable;
  database: Db.DbItem;
}

const DatabaseTable = (props: DatabaseTableProps) => {
  const { database, table } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 编辑dbTable
  const handleEditTable = () => {
    dispatch(onEditDbTable({ dbId: database.id, dbTableId: table.id }));
  };
  // 删除table
  const handleDeleteTable = async () => {
    const confirmed = await $.confirm(
      i18n.text("db.table.delete.title", { tableName: table.tableName }),
      i18n.text("db.table.delete.confirm")
    );
    if (confirmed) {
      dispatch(onDeleteDbTable({ dbId: database.id, dbTableId: table.id }));
    }
  };
  return (
    <div className={classNames(styles.container)}>
      <EllipsisText>{table.tableName}</EllipsisText>
      <Space className={styles.icons} size={2}>
        <Tip text={i18n.text("db.table.edit.hint")}>
          <Icon
            className={classNames(styles.icon)}
            size={14}
            button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleEditTable();
            }}
            type={IconType.EDIT}
          />
        </Tip>
        <Tip text={i18n.text("db.table.edit.hint")}>
          <Icon
            className={classNames(styles.icon)}
            size={14}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleDeleteTable();
            }}
            button
            type={IconType.TRASH}
          />
        </Tip>
      </Space>
    </div>
  );
};

export default DatabaseTable;

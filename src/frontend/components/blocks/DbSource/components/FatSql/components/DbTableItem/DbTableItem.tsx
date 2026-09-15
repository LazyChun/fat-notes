import React from "react";
import classNames from "classnames";
import styles from "./DbTableItem.less";
import { TableActions } from "../";

interface DbTableItemProps {
  dsItem: Db.DbSourceItem;
  dsTable: Db.DbsTable;
  onEdit: (dbTable: Db.DbsTable) => void;
  onActiveTab: (activeTab: string) => void;
}

const DbTableItem = (props: DbTableItemProps) => {
  const { dsTable, onEdit, onActiveTab, dsItem } = props;
  return (
    <span className={classNames(styles.container)}>
      <div style={{ width: 8 }}></div>
      {dsTable.name}
      <TableActions
        dsItem={dsItem}
        dsTable={dsTable}
        onEdit={onEdit}
        onActiveTab={onActiveTab}
      />
    </span>
  );
};

export default DbTableItem;

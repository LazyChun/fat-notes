/*
 * @Author: zhangchun
 * @Date: 2026-09-15 23:19:06
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 23:19:06
 */
import React from "react";
import classNames from "classnames";
import styles from "./DsTableItem.less";
import { TableActions } from "../";

interface DsTableItemProps {
  dsTable: Db.DbsTable;
  onEdit: (dsTable: Db.DbsTable) => void;
  onActiveTab: (activeTab: string) => void;
}

const DsTableItem = (props: DsTableItemProps) => {
  const { dsTable, onEdit, onActiveTab } = props;
  return (
    <span className={classNames(styles.container)}>
      <div style={{ width: 8 }}></div>
      {dsTable.name}
      <TableActions
        dbTable={dsTable}
        onEdit={onEdit}
        onActiveTab={onActiveTab}
      />
    </span>
  );
};

export default DsTableItem;

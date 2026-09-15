import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import styles from "./MySqlActions.less";
import {
  AddRowButton,
  RemoveRowsButton,
  ImportRowsButton,
  ExportRowsButton,
  TableColsButton,
  SyncDbButton,
} from "./components";

interface MySqlActionsProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const MySqlActions = (props: MySqlActionsProps) => {
  const { dbItem, dbTable } = props;
  return (
    <div className={classNames(styles.container)}>
      <div className={styles.title}>
        <div>{dbItem.name}</div>
        <div>/</div>
        <div style={{ color: "#1677ff", fontWeight: "bold" }}>
          {dbTable.tableName}
        </div>
      </div>
      <div className={classNames(styles.actions)}>
        <ImportRowsButton dbItem={dbItem} dbTable={dbTable} />
        <ExportRowsButton dbItem={dbItem} dbTable={dbTable} />
        <SyncDbButton dbItem={dbItem} dbTable={dbTable} />
        <AddRowButton dbItem={dbItem} dbTable={dbTable} />
        <RemoveRowsButton dbItem={dbItem} dbTable={dbTable} />
        <TableColsButton dbItem={dbItem} dbTable={dbTable} />
      </div>
    </div>
  );
};

export default MySqlActions;

import React from "react";
import classNames from "classnames";
import styles from "./TimescaleDbActions.less";

import {
  AddRowButton,
  RemoveRowsButton,
  ImportRowsButton,
  ExportRowsButton,
  TableColsButton,
  SyncDbButton,
} from "./components";

interface TimescaleDbActionsProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const TimescaleDbActions = (props: TimescaleDbActionsProps) => {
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

export default TimescaleDbActions;

import React from "react";
import classNames from "classnames";
import styles from "./FatSqlActions.less";
import { Button } from "antd";
import { useI18n } from "hooks";
import {
  AddRowButton,
  RemoveRowsButton,
  ImportRowsButton,
  ExportRowsButton,
  TableColsButton,
} from "./components";

interface FatSqlActionsProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const FatSqlActions = (props: FatSqlActionsProps) => {
  const { dbItem, dbTable } = props;
  // 国际化
  const i18n = useI18n();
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
        <AddRowButton dbItem={dbItem} dbTable={dbTable} />
        <RemoveRowsButton dbItem={dbItem} dbTable={dbTable} />
        <TableColsButton dbItem={dbItem} dbTable={dbTable} />
      </div>
    </div>
  );
};

export default FatSqlActions;

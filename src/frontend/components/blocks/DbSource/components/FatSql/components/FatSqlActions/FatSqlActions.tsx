import React, { Key } from "react";
import styles from "./FatSqlActions.less";
import classNames from "classnames";
import {
  AddRowButton,
  ExportRowsButton,
  ImportRowsButton,
  RemoveRowsButton,
} from "./components";

interface FatSqlActionsProps {
  dsTable: Db.DbsTable;
  dsItem: Db.DbSourceItem;
  items: Db.DbRow[];
  selectedKeys: Key[];
  onQuery: () => void;
}

const FatSqlActions = (props: FatSqlActionsProps) => {
  const { dsItem, dsTable, items, onQuery, selectedKeys } = props;
  return (
    <div className={styles.container}>
      <div className={styles.title}>
        <div>{dsItem.name}</div>
        <div>/</div>
        <div style={{ color: "#1677ff", fontWeight: "bold" }}>
          {dsTable.name}
        </div>
      </div>
      <div className={classNames(styles.actions)}>
        <ImportRowsButton dsItem={dsItem} dsTable={dsTable} />
        <ExportRowsButton dsItem={dsItem} dsTable={dsTable} />
        <AddRowButton
          dsItem={dsItem}
          dsTable={dsTable}
          items={items}
          onQuery={onQuery}
        />
        <RemoveRowsButton
          dsItem={dsItem}
          dsTable={dsTable}
          selectedKeys={selectedKeys}
          onQuery={onQuery}
        />
      </div>
    </div>
  );
};

export default FatSqlActions;

import React, { Key } from "react";
import classNames from "classnames";
import styles from "./BaseActions.less";
import {
  AddRowButton,
  ExportRowsButton,
  ImportRowsButton,
  RemoveRowsButton,
} from "./components";

interface BaseActionsProps {
  dsTable: Db.DbsTable;
  dsItem: Db.DbSourceItem;
  selectedKeys: Key[];
  items: Db.DbRow[];
  onQuery: () => void;
}

const BaseActions = (props: BaseActionsProps) => {
  const { dsItem, dsTable, onQuery, selectedKeys, items } = props;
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

export default BaseActions;

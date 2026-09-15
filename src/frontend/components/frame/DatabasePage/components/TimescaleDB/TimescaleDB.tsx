import React from "react";
import classNames from "classnames";
import styles from "./TimescaleDB.less";
import { TimescaleDbDataFilter, TimescaleDbTable } from "./components";

interface TimescaleDBProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const TimescaleDB = (props: TimescaleDBProps) => {
  const { dbTable, dbItem } = props;
  return (
    <div className={classNames(styles.container)}>
      <TimescaleDbDataFilter dbItem={dbItem} dbTable={dbTable} />
      <TimescaleDbTable dbItem={dbItem} dbTable={dbTable} />
    </div>
  );
};

export default TimescaleDB;

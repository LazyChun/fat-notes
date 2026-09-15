import React from "react";
import classNames from "classnames";
import styles from "./MariaDB.less";
import { MariaDbDataFilter, MariaDbTable } from "./components";

interface MariaDBProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const MariaDB = (props: MariaDBProps) => {
  const { dbItem, dbTable } = props;
  return (
    <div className={classNames(styles.container)}>
      <MariaDbDataFilter dbItem={dbItem} dbTable={dbTable} />
      <MariaDbTable dbItem={dbItem} dbTable={dbTable} />
    </div>
  );
};

export default MariaDB;

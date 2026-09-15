import React from "react";
import classNames from "classnames";
import styles from "./FatSql.less";
import { FatSqlTable, DataFilter } from "./components";

interface FatSqlProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const FatSql = (props: FatSqlProps) => {
  const { dbItem, dbTable } = props;
  return (
    <div className={classNames(styles.container)}>
      <DataFilter dbItem={dbItem} dbTable={dbTable} />
      <FatSqlTable dbItem={dbItem} dbTable={dbTable} />
    </div>
  );
};

export default FatSql;

import React from "react";
import classNames from "classnames";
import styles from "./PostgreSql.less";
import { PostgreSqlDataFilter, PostgreSqlTable } from "./components";

interface PostgreSqlProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const PostgreSql = (props: PostgreSqlProps) => {
  const { dbTable, dbItem } = props;
  return (
    <div className={classNames(styles.container)}>
      <PostgreSqlDataFilter dbItem={dbItem} dbTable={dbTable} />
      <PostgreSqlTable dbItem={dbItem} dbTable={dbTable} />
    </div>
  );
};

export default PostgreSql;

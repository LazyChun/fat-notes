import React from "react";
import classNames from "classnames";
import styles from "./MySql.less";
import { MySqlDataFilter, MySqlTable } from "./components";

interface MySqlProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const MySql = (props: MySqlProps) => {
  const { dbTable, dbItem } = props;
  return (
    <div className={classNames(styles.container)}>
      <MySqlDataFilter dbItem={dbItem} dbTable={dbTable} />
      <MySqlTable dbItem={dbItem} dbTable={dbTable} />
    </div>
  );
};

export default MySql;

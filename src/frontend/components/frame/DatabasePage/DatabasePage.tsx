import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./DatabasePage.less";
import {
  EmptyHint,
  FatSql,
  MySql,
  MariaDB,
  PostgreSql,
  TimescaleDB,
} from "./components";
import { If, Else, Then, Switch, Case } from "react-if";
import { useAppSelector } from "reducers/store";

// 数据库管理页面
const DatabasePage = () => {
  const db = useAppSelector((state) => state.db);
  const { activeDbKey, items } = db;
  const activeItem = items.find((item) => item.id === activeDbKey);
  const [activeTable, dbItem] = useMemo(() => {
    if (activeItem) {
      return [undefined, undefined];
    }
    const dbItem = items.find((item) =>
      item.tables?.find((t) => t.id === activeDbKey)
    );
    const activeTable = dbItem?.tables?.find((t) => t.id == activeDbKey);
    return [activeTable, dbItem];
  }, [!!activeItem, items, activeDbKey]);
  return (
    <div className={classNames(styles.container)}>
      <If condition={!!activeItem}>
        <Then>
          <EmptyHint dbItem={activeItem} />
        </Then>
        <Else>
          <Switch>
            <Case condition={dbItem?.dbType === "fatsql"}>
              <FatSql dbItem={dbItem} dbTable={activeTable} />
            </Case>
            <Case condition={dbItem?.dbType === "mysql"}>
              <MySql dbItem={dbItem} dbTable={activeTable} />
            </Case>
            <Case condition={dbItem?.dbType === "mariadb"}>
              <MariaDB dbItem={dbItem} dbTable={activeTable} />
            </Case>
            <Case condition={dbItem?.dbType === "postgresql"}>
              <PostgreSql dbItem={dbItem} dbTable={activeTable} />
            </Case>
            <Case condition={dbItem?.dbType === "timescaledb"}>
              <TimescaleDB dbItem={dbItem} dbTable={activeTable} />
            </Case>
          </Switch>
        </Else>
      </If>
    </div>
  );
};

export default DatabasePage;

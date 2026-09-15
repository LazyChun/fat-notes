import React from "react";
import classNames from "classnames";
import { BlockFrame } from "../";
import styles from "./DbSource.less";
import { Switch, Case, Default } from "react-if";
import { FatSql, MySql, MariaDB, PostgreSql, TimescaleDB } from "./components";
import { useAppSelector } from "reducers/store";

interface DbSourceProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 数据源卡片
const DbSource = (props: DbSourceProps) => {
  const { item, inConfig } = props;
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find(
    (dbItem) => dbItem.id === item.options?.dbSource?.dsInfo?.dbId
  );
  const dbType = dbItem?.dbType;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <Switch>
          <Case condition={dbType === "fatsql"}>
            <FatSql item={item} />
          </Case>
          <Case condition={dbType === "mysql"}>
            <MySql item={item} />
          </Case>
          <Case condition={dbType === "mariadb"}>
            <MariaDB item={item} />
          </Case>
          <Case condition={dbType === "postgresql"}>
            <PostgreSql item={item} />
          </Case>
          <Case condition={dbType === "timescaledb"}>
            <TimescaleDB item={item} />
          </Case>
          <Default></Default>
        </Switch>
      </div>
    </BlockFrame>
  );
};

export default DbSource;

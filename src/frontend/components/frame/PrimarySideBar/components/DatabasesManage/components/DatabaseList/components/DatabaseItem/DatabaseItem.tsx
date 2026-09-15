import React from "react";
import classNames from "classnames";
import styles from "./DatabaseItem.less";
import { Icon, Tip, EllipsisText } from "components";
import { IconType } from "enums";
import { Space } from "antd";
import { useI18n } from "hooks";
import { Switch, Case, When } from "react-if";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  onEditDb,
  onDeleteDatabase,
  onNewDbTable,
} from "reducers/frame/dbSlice";

interface DatabaseItemProps {
  database: Db.DbItem;
}

const DatabaseItem = (props: DatabaseItemProps) => {
  const { database } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 编辑数据项
  const handleEditDatabase = () => {
    dispatch(onEditDb(database.id));
  };
  // 删除数据库项
  const handleDeleteDatabase = async () => {
    const confirmed = await $.confirm(
      i18n.text("db.delete.title", { dbName: database.name }),
      database.dbType === "fatsql"
        ? i18n.text("db.delete.confirm.sqlite")
        : i18n.text("db.delete.confirm")
    );
    if (confirmed) {
      dispatch(onDeleteDatabase({ dbId: database.id }));
    }
  };
  // 新建数据表
  const handleAddDbTable = () => {
    dispatch(onNewDbTable(database.id));
  };

  return (
    <div className={classNames(styles.container)}>
      <Space size={2}>
        <Switch>
          <Case condition={database.dbType === "fatsql"}>
            <Icon size={16} type={IconType.SQLITE} />
          </Case>
          <Case condition={database.dbType === "mysql"}>
            <Icon size={16} type={IconType.MY_SQL} />
          </Case>
          <Case condition={database.dbType === "mariadb"}>
            <Icon size={16} type={IconType.MARIA_DB} />
          </Case>
          <Case condition={database.dbType === "postgresql"}>
            <Icon size={16} type={IconType.POSTGRE_SQL} />
          </Case>
          <Case condition={database.dbType === "timescaledb"}>
            <Icon size={16} type={IconType.TIMESCALE_DB} />
          </Case>
        </Switch>
        <EllipsisText>{database.name}</EllipsisText>
      </Space>
      <Space size={2} className={styles.icons}>
        <When condition={database.dbType === "fatsql"}>
          <Tip text={i18n.text("db.table.add.hint")}>
            <Icon
              className={classNames(styles.icon)}
              size={14}
              button
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                handleAddDbTable();
              }}
              type={IconType.ADD}
            />
          </Tip>
        </When>
        <Tip text={i18n.text("db.edit.hint")}>
          <Icon
            className={classNames(styles.icon)}
            size={14}
            button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleEditDatabase();
            }}
            type={IconType.EDIT}
          />
        </Tip>
        <Tip text={i18n.text("db.delete.hint")}>
          <Icon
            className={classNames(styles.icon)}
            size={14}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleDeleteDatabase();
            }}
            button
            type={IconType.TRASH}
          />
        </Tip>
      </Space>
    </div>
  );
};

export default DatabaseItem;

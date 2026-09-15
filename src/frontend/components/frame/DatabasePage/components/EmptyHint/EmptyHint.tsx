import React from "react";
import styles from "./EmptyHint.less";
import classNames from "classnames";
import { Button } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onNewDbTable } from "reducers/frame/dbSlice";
import { isEmpty } from "lodash";

interface EmptyHintProps {
  dbItem: Db.DbItem;
}

const EmptyHint = (props: EmptyHintProps) => {
  const { dbItem } = props;
  // 国际化
  const i18n = useI18n();

  const dispatch = useAppDispatch();
  // 新建数据表
  const handleNewDbTable = () => {
    dispatch(onNewDbTable(dbItem.id));
  };
  return (
    <div className={classNames(styles.container)}>
      {isEmpty(dbItem.tables) ? (
        <Button onClick={() => handleNewDbTable()} type={"primary"}>
          {i18n.text("db.empty.table.new")}
        </Button>
      ) : (
        <div>
          {i18n.text("db.empty.table.current", { dbName: dbItem.name })}
        </div>
      )}
    </div>
  );
};

export default EmptyHint;

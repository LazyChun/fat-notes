import React from "react";
import classNames from "classnames";
import styles from "./DatabasesManage.less";
import { DatabasesManageHeader, DatabaseList } from "./components";

const DatabasesManage = () => {
  return (
    <div className={classNames(styles.container)}>
      <DatabasesManageHeader />
      <DatabaseList />
    </div>
  );
};

export default DatabasesManage;

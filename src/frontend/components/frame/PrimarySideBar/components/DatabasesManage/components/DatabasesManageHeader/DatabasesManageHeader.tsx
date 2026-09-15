import React from "react";
import styles from "./DatabasesManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface DatabasesManageHeaderProps {}

// 文件头部
const DatabasesManageHeader = (props: DatabasesManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.databasesManage.title")}
      </div>
    </div>
  );
};

export default DatabasesManageHeader;

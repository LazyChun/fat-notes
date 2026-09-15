import React from "react";
import styles from "./UserManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface UserManageHeaderProps {}

// 文件头部
const UserManageHeader = (props: UserManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.userManage.title")}
      </div>
    </div>
  );
};

export default UserManageHeader;

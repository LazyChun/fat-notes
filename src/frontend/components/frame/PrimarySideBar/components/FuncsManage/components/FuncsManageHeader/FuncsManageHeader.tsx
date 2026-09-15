import React from "react";
import styles from "./FuncsManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface FuncsManageHeaderProps {}

// 文件头部
const FuncsManageHeader = (props: FuncsManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.funcsManage.title")}
      </div>
    </div>
  );
};

export default FuncsManageHeader;

import React from "react";
import styles from "./ExtensionsManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface ExtensionsManageHeaderProps {}

// 文件头部
const ExtensionsManageHeader = (props: ExtensionsManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.extensionsManage.title")}
      </div>
    </div>
  );
};

export default ExtensionsManageHeader;

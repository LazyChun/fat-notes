import React from "react";
import styles from "./AiManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface AiManageHeaderProps {}

// 文件头部
const AiManageHeader = (props: AiManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.aiManage.title")}
      </div>
    </div>
  );
};

export default AiManageHeader;

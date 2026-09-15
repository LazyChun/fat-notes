import React from "react";
import styles from "./SettingsManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface SettingsManageHeaderProps {}

// 文件头部
const SettingsManageHeader = (props: SettingsManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.settingsManage.title")}
      </div>
    </div>
  );
};

export default SettingsManageHeader;

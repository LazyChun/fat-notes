import React from "react";
import styles from "./FilesManageHeader.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface FilesManageHeaderProps {}

// 文件头部
const FilesManageHeader = (props: FilesManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.filesManage.title")}
      </div>
    </div>
  );
};

export default FilesManageHeader;

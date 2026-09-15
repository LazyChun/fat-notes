import React from "react";
import styles from "./RunManageTitle.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface RunManageHeaderProps {}

// 文件头部
const RunManageHeader = (props: RunManageHeaderProps) => {
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>{i18n.text("run.title")}</div>
    </div>
  );
};

export default RunManageHeader;

import React from "react";
import styles from "./FilesManage.less";
import classnames from "classnames";
import { FilesManageHeader, FilesCollapse } from "./components";

interface FilesManageProps {}

// 文件管理器
const FilesManage = (props: FilesManageProps) => {
  return (
    <div className={classnames(styles.container)}>
      <FilesManageHeader />
      <FilesCollapse />
    </div>
  );
};

export default FilesManage;

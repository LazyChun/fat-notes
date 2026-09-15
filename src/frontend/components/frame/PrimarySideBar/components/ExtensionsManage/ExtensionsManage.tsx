import React from "react";
import styles from "./ExtensionsManage.less";
import classnames from "classnames";
import { ExtensionsCatalogs, ExtensionsManageHeader } from "./components";

const ExtensionsManage = () => {
  return (
    <div className={classnames(styles.container)}>
      <ExtensionsManageHeader />
      <ExtensionsCatalogs />
    </div>
  );
};

export default ExtensionsManage;

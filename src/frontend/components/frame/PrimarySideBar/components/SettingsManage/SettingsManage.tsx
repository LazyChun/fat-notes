import React from "react";
import styles from "./SettingsManage.less";
import { SettingsManageHeader, SettingsCatalogs } from "./components";

const SettingsManage: React.FC = () => {
  return (
    <div className={styles.container}>
      <SettingsManageHeader />
      <SettingsCatalogs />
    </div>
  );
};

export default SettingsManage;

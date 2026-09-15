import React from "react";
import styles from "./MenusEmpty.less";
import { useI18n } from "hooks";

const MenusEmpty = () => {
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.empty}>{i18n.text("action.empty")}</div>
    </div>
  );
};

export default MenusEmpty;

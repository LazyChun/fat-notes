import React from "react";
import styles from "./AlertOptions.less";

interface AlertOptionsProps {
  item: Block.Item;
}

// 告警配置
const AlertOptions = (props: AlertOptionsProps) => {
  return <div className={styles.container}></div>;
};

export default AlertOptions;

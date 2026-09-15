import React from "react";
import styles from "./ElseCondition.less";
import { useI18n } from "hooks";

const ElseCondition = () => {
  const i18n = useI18n();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.conditionName}>
          {i18n.text("block.flow.node.config.if.elseName")}
        </span>
      </div>
    </div>
  );
};

export default ElseCondition;

import React, { useMemo } from "react";
import styles from "./ScKeyboardClickNode.less";

interface ScKeyboardClickNodeProps {
  node: LogicFlow.ScKeyboardClickNode;
  i18n: I18nFn;
}

const ScKeyboardClickNode = (props: ScKeyboardClickNodeProps) => {
  const { node, i18n } = props;

  const actionText = useMemo(() => {
    const action = node.action || "click";
    return i18n.text(
      `block.flow.node.config.scKeyboardClick.action.${action}`,
    );
  }, [node.action, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scKeyboardClick.key")}
        </span>
        <span className={styles.value}>{node.key || "-"}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scKeyboardClick.action")}
        </span>
        <span className={styles.value}>{actionText}</span>
      </div>
    </div>
  );
};

export default ScKeyboardClickNode;

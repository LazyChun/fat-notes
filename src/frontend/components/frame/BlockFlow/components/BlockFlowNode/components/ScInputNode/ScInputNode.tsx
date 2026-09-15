import React from "react";
import styles from "./ScInputNode.less";

interface ScInputNodeProps {
  node: LogicFlow.ScInputNode;
  i18n: I18nFn;
}

const ScInputNode = (props: ScInputNodeProps) => {
  const { node, i18n } = props;

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scInput.text")}
        </span>
        <span className={styles.value} title={node.text}>
          {node.text}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scInput.pasteMode")}
        </span>
        <span className={styles.value}>
          {node.pasteMode ? i18n.text("common.yes") : i18n.text("common.no")}
        </span>
      </div>
    </div>
  );
};

export default ScInputNode;

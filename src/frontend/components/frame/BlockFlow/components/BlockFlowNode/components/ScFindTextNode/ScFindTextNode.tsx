import React from "react";
import styles from "./ScFindTextNode.less";

interface ScFindTextNodeProps {
  node: LogicFlow.ScFindTextNode;
  i18n: I18nFn;
}

const ScFindTextNode = (props: ScFindTextNodeProps) => {
  const { node, i18n } = props;

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindText.text")}
        </span>
        <span className={styles.value} title={node.text}>
          {node.text}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindText.similarity")}
        </span>
        <span className={styles.value}>{node.similarity ?? 0.9}</span>
      </div>
    </div>
  );
};

export default ScFindTextNode;

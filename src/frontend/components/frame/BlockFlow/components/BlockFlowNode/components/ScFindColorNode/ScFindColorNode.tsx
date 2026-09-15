import React from "react";
import styles from "./ScFindColorNode.less";

interface ScFindColorNodeProps {
  node: LogicFlow.ScFindColorNode;
  i18n: I18nFn;
}

const ScFindColorNode = (props: ScFindColorNodeProps) => {
  const { node, i18n } = props;

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindColor.color")}
        </span>
        <span className={styles.value}>
          <div
            className={styles.colorBlock}
            style={{ backgroundColor: node.color }}
          ></div>
          {node.color}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindColor.similarity")}
        </span>
        <span className={styles.value}>{node.similarity ?? 0.9}</span>
      </div>
    </div>
  );
};

export default ScFindColorNode;

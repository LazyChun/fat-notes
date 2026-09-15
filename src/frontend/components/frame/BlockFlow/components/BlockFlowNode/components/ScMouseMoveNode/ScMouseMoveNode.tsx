import React, { useMemo } from "react";
import styles from "./ScMouseMoveNode.less";

interface ScMouseMoveNodeProps {
  node: LogicFlow.ScMouseMoveNode;
  i18n: I18nFn;
}

const ScMouseMoveNode = (props: ScMouseMoveNodeProps) => {
  const { node, i18n } = props;

  const moveTypeText = useMemo(() => {
    const moveType = node.moveType || "instant";
    return i18n.text(
      `block.flow.node.config.scMouseMove.moveType.${moveType}`,
    );
  }, [node.moveType, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scMouseMove.moveType")}
        </span>
        <span className={styles.value}>{moveTypeText}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scMouseMove.targetPos")}
        </span>
        <span className={styles.value}>
          {node.x || 0}, {node.y || 0}
        </span>
      </div>
    </div>
  );
};

export default ScMouseMoveNode;

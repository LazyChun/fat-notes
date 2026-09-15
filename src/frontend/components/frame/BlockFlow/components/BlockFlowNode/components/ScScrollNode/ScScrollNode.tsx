import React, { useMemo } from "react";
import styles from "./ScScrollNode.less";

interface ScScrollNodeProps {
  node: LogicFlow.ScScrollNode;
  i18n: I18nFn;
}

const ScScrollNode = (props: ScScrollNodeProps) => {
  const { node, i18n } = props;

  const orientationText = useMemo(() => {
    const orientation = node.orientation || "vertical";
    return i18n.text(
      `block.flow.node.config.scScroll.orientation.${orientation}`,
    );
  }, [node.orientation, i18n.locale]);

  const directionText = useMemo(() => {
    const direction = node.direction || "down";
    return i18n.text(`block.flow.node.config.scScroll.direction.${direction}`);
  }, [node.direction, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scScroll.orientation")}
        </span>
        <span className={styles.value}>{orientationText}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scScroll.direction")}
        </span>
        <span className={styles.value}>{directionText}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scScroll.amount")}
        </span>
        <span className={styles.value}>{node.amount || 0}</span>
      </div>
    </div>
  );
};

export default ScScrollNode;

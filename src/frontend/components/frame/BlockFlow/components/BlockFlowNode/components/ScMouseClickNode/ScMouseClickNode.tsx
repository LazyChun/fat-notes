import React, { useMemo } from "react";
import styles from "./ScMouseClickNode.less";

interface ScMouseClickNodeProps {
  node: LogicFlow.ScMouseClickNode;
  i18n: I18nFn;
}

const ScMouseClickNode = (props: ScMouseClickNodeProps) => {
  const { node, i18n } = props;

  const buttonText = useMemo(() => {
    const button = node.button || "left";
    return i18n.text(`block.flow.node.config.scMouseClick.button.${button}`);
  }, [node.button, i18n.locale]);

  const clickTypeText = useMemo(() => {
    const clickType = node.clickType || "click";
    return i18n.text(
      `block.flow.node.config.scMouseClick.clickType.${clickType}`,
    );
  }, [node.clickType, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scMouseClick.button")}
        </span>
        <span className={styles.value}>{buttonText}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scMouseClick.clickType")}
        </span>
        <span className={styles.value}>{clickTypeText}</span>
      </div>
    </div>
  );
};

export default ScMouseClickNode;

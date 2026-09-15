import React, { useMemo } from "react";
import styles from "./ScReadFromClipboardNode.less";

interface ScReadFromClipboardNodeProps {
  node: LogicFlow.ScReadFromClipboardNode;
  i18n: I18nFn;
}

const ScReadFromClipboardNode = (props: ScReadFromClipboardNodeProps) => {
  const { node, i18n } = props;

  const readTypeText = useMemo(() => {
    const readType = node.readType || "text";
    return i18n.text(
      `block.flow.node.config.scReadFromClipboard.type.${readType}`,
    );
  }, [node.readType, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scReadFromClipboard.type")}
        </span>
        <span className={styles.value}>{readTypeText}</span>
      </div>
    </div>
  );
};

export default ScReadFromClipboardNode;

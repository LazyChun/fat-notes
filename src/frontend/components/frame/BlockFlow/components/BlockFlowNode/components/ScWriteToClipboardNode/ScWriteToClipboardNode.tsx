import React, { useMemo } from "react";
import styles from "./ScWriteToClipboardNode.less";

interface ScWriteToClipboardNodeProps {
  node: LogicFlow.ScWriteToClipboardNode;
  i18n: I18nFn;
}

const ScWriteToClipboardNode = (props: ScWriteToClipboardNodeProps) => {
  const { node, i18n } = props;

  const writeTypeText = useMemo(() => {
    const writeType = node.writeType || "text";
    return i18n.text(
      `block.flow.node.config.scWriteToClipboard.type.${writeType}`,
    );
  }, [node.writeType, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scWriteToClipboard.type")}
        </span>
        <span className={styles.value}>{writeTypeText}</span>
      </div>
      {node.writeType === "text" && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.scWriteToClipboard.text")}
          </span>
          <span className={styles.value} title={node.text}>
            {node.text || "-"}
          </span>
        </div>
      )}
      {node.writeType === "file" && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.scWriteToClipboard.filePath")}
          </span>
          <span className={styles.value} title={node.filePath}>
            {node.filePath || "-"}
          </span>
        </div>
      )}
    </div>
  );
};

export default ScWriteToClipboardNode;

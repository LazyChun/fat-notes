import React, { useMemo } from "react";
import styles from "./ScScreenshotNode.less";

interface ScScreenshotNodeProps {
  node: LogicFlow.ScScreenshotNode;
  i18n: I18nFn;
}

const ScScreenshotNode = (props: ScScreenshotNodeProps) => {
  const { node, i18n } = props;

  const typeText = useMemo(() => {
    const type = node.screenshotType || "full";
    return i18n.text(`block.flow.node.config.scScreenshot.type.${type}`);
  }, [node.screenshotType, i18n.locale]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scScreenshot.type")}
        </span>
        <span className={styles.value}>{typeText}</span>
      </div>
      {node.savePath && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.scScreenshot.savePath")}
          </span>
          <span className={styles.value} title={node.savePath}>
            {node.savePath}
          </span>
        </div>
      )}
    </div>
  );
};

export default ScScreenshotNode;

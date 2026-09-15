import React, { useMemo } from "react";
import styles from "./ScFindImgNode.less";
import { useI18n } from "hooks";

interface ScFindImgNodeProps {
  node: LogicFlow.ScFindImgNode;
  i18n: I18nFn;
}

const ScFindImgNode = (props: ScFindImgNodeProps) => {
  const { node, i18n } = props;

  const imagePath = useMemo(() => {
    if (node.imagePath) {
      return node.imagePath;
    }
    if (node.imageRefKey) {
      return node.imageRefKey;
    }
    return "-";
  }, [node.imagePath, node.imageRefKey]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindImg.imagePath")}
        </span>
        <span className={styles.value} title={imagePath}>
          {imagePath}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scFindImg.similarity")}
        </span>
        <span className={styles.value}>{node.similarity ?? 0.6}</span>
      </div>
    </div>
  );
};

export default ScFindImgNode;

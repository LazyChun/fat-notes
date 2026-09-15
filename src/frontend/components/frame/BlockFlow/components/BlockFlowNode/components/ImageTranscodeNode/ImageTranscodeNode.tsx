import React, { useMemo } from "react";
import styles from "./ImageTranscodeNode.less";
import { useI18n } from "hooks";

interface ImageTranscodeNodeProps {
  node: LogicFlow.ImageTranscodeNode;
}

const ImageTranscodeNode = (props: ImageTranscodeNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  const ui = useMemo(() => {
    const imagePath = (node.imagePath || "").trim();
    const outputImageFormat = (node.outputImageFormat || "").trim();
    const outputImagePath = (node.outputImagePath || "").trim();
    return {
      imagePath,
      outputImageFormat,
      outputImagePath,
    };
  }, [node.imagePath, node.outputImageFormat, node.outputImagePath]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.imageTranscode.imagePath")}
        </span>
        <span
          className={`${styles.value} ${ui.imagePath ? "" : styles.valueEmpty}`}
        >
          {ui.imagePath || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.imageTranscode.outputImageFormat")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputImageFormat ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputImageFormat || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.imageTranscode.outputImagePath")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputImagePath ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputImagePath || "-"}
        </span>
      </div>
    </div>
  );
};

export default ImageTranscodeNode;


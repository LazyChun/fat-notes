import React, { useMemo } from "react";
import styles from "./VideoTranscodeNode.less";
import { useI18n } from "hooks";

interface VideoTranscodeNodeProps {
  node: LogicFlow.VideoTranscodeNode;
}

const VideoTranscodeNode = (props: VideoTranscodeNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  const ui = useMemo(() => {
    const videoPath = (node.videoPath || "").trim();
    const outputVideoFormat = (node.outputVideoFormat || "").trim();
    const outputVideoPath = (node.outputVideoPath || "").trim();
    return {
      videoPath,
      outputVideoFormat,
      outputVideoPath,
    };
  }, [node.videoPath, node.outputVideoFormat, node.outputVideoPath]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.videoTranscode.videoPath")}
        </span>
        <span
          className={`${styles.value} ${ui.videoPath ? "" : styles.valueEmpty}`}
        >
          {ui.videoPath || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.videoTranscode.outputVideoFormat")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputVideoFormat ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputVideoFormat || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.videoTranscode.outputVideoPath")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputVideoPath ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputVideoPath || "-"}
        </span>
      </div>
    </div>
  );
};

export default VideoTranscodeNode;


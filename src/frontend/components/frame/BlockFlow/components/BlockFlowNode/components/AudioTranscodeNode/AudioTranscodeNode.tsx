import React, { useMemo } from "react";
import styles from "./AudioTranscodeNode.less";
import { useI18n } from "hooks";

interface AudioTranscodeNodeProps {
  node: LogicFlow.AudioTranscodeNode;
}

const AudioTranscodeNode = (props: AudioTranscodeNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  const ui = useMemo(() => {
    const audioPath = (node.audioPath || "").trim();
    const outputAudioFormat = (node.outputAudioFormat || "").trim();
    const outputAudioPath = (node.outputAudioPath || "").trim();
    return {
      audioPath,
      outputAudioFormat,
      outputAudioPath,
    };
  }, [node.audioPath, node.outputAudioFormat, node.outputAudioPath]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.audioTranscode.audioPath")}
        </span>
        <span
          className={`${styles.value} ${ui.audioPath ? "" : styles.valueEmpty}`}
        >
          {ui.audioPath || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.audioTranscode.outputAudioFormat")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputAudioFormat ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputAudioFormat || "-"}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.audioTranscode.outputAudioPath")}
        </span>
        <span
          className={`${styles.value} ${
            ui.outputAudioPath ? "" : styles.valueEmpty
          }`}
        >
          {ui.outputAudioPath || "-"}
        </span>
      </div>
    </div>
  );
};

export default AudioTranscodeNode;

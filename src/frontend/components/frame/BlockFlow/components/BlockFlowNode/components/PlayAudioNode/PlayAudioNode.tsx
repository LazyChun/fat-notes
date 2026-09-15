import React, { useMemo } from "react";
import styles from "./PlayAudioNode.less";
import { InputTags } from "../base";
import { useI18n } from "hooks";

interface PlayAudioNodeProps {
  node?: LogicFlow.PlayAudioNode;
}

const PlayAudioNode = (props: PlayAudioNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const audioPath = useMemo(() => {
    const t = String(node?.audioPath || "").trim();
    return t || "-";
  }, [node?.audioPath]);

  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, opacity: 0.85, minWidth: 72 }}>
          {i18n.text("block.flow.node.playAudio.audioPath")}
        </span>
        <span
          style={{
            fontSize: 12,
            flex: "1 1 auto",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={audioPath === "-" ? "" : audioPath}
        >
          {audioPath}
        </span>
      </div>
    </div>
  );
};

export default PlayAudioNode;

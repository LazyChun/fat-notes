import React, { useMemo } from "react";
import styles from "./PlayVideoNode.less";
import { InputTags } from "../base";
import { useI18n } from "hooks";

interface PlayVideoNodeProps {
  node?: LogicFlow.PlayVideoNode;
}

const PlayVideoNode = (props: PlayVideoNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  const videoPath = useMemo(() => {
    const t = String(node?.videoPath || "").trim();
    return t || "-";
  }, [node?.videoPath]);

  const screenTypeLabel = useMemo(() => {
    const t = String(node?.screenType || "window");
    if (t === "full") return i18n.text("block.flow.node.playVideo.screenType.full");
    if (t === "custom") return i18n.text("block.flow.node.playVideo.screenType.custom");
    return i18n.text("block.flow.node.playVideo.screenType.window");
  }, [node?.screenType, i18n.locale]);

  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, opacity: 0.85, minWidth: 72 }}>
          {i18n.text("block.flow.node.playVideo.videoPath")}
        </span>
        <span
          style={{
            fontSize: 12,
            flex: "1 1 auto",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={videoPath === "-" ? "" : videoPath}
        >
          {videoPath}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, opacity: 0.85, minWidth: 72 }}>
          {i18n.text("block.flow.node.playVideo.screenType")}
        </span>
        <span style={{ fontSize: 12, opacity: 0.9 }}>{screenTypeLabel}</span>
      </div>
    </div>
  );
};

export default PlayVideoNode;

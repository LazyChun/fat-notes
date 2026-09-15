import React, { useEffect, useMemo, useRef } from "react";
import styles from "./TTSNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface TTSNodeProps {
  node?: LogicFlow.TTSNode;
}

const TTSNode = (props: TTSNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { tts, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (tts.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, tts.length, loading]);

  const ttsName = useMemo(() => {
    const id = String(node?.ttsId || "").trim();
    if (!id) return "-";
    const item = tts.find((x) => x.id === id);
    return item ? item.name : id;
  }, [tts, node?.ttsId]);

  const ttsNameTitle = useMemo(() => {
    return ttsName === "-" ? "" : ttsName;
  }, [ttsName]);

  const ttsValueClassName = useMemo(() => {
    return ttsName === "-"
      ? `${styles.value} ${styles.valueEmpty}`
      : styles.value;
  }, [ttsName]);

  const text = useMemo(() => {
    const t = String(node?.text || "").trim();
    return t || "-";
  }, [node?.text]);

  return (
    <div className={styles.container}>
      {/* <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.tts.ttsEngine")}
        </span>
        <span className={ttsValueClassName} title={ttsNameTitle}>
          {ttsName}
        </span>
      </div> */}
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.tts.text")}
        </span>
        <span className={styles.value} title={text === "-" ? "" : text}>
          {text}
        </span>
      </div>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default TTSNode;

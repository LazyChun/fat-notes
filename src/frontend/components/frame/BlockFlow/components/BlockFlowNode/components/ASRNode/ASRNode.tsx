import React, { useEffect, useMemo, useRef } from "react";
import styles from "./ASRNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface ASRNodeProps {
  node?: LogicFlow.ASRNode;
}

const ASRNode = (props: ASRNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { asrs, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (asrs.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, asrs.length, loading]);

  const asrName = useMemo(() => {
    const id = String(node?.asrId || "").trim();
    if (!id) return "-";
    const item = asrs.find((x) => x.id === id);
    return item ? item.name : id;
  }, [asrs, node?.asrId]);

  const asrNameTitle = useMemo(() => {
    return asrName === "-" ? "" : asrName;
  }, [asrName]);

  const asrValueClassName = useMemo(() => {
    return asrName === "-"
      ? `${styles.value} ${styles.valueEmpty}`
      : styles.value;
  }, [asrName]);

  const audioPath = useMemo(() => {
    const t = String(node?.audioOSSPath || "").trim();
    return t || "-";
  }, [node?.audioOSSPath]);

  return (
    <div className={styles.container}>
      {/* <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.asr.asrEngine")}
        </span>
        <span className={asrValueClassName} title={asrNameTitle}>
          {asrName}
        </span>
      </div> */}
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.asr.audioPath")}
        </span>
        <span
          className={styles.value}
          title={audioPath === "-" ? "" : audioPath}
        >
          {audioPath}
        </span>
      </div>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ASRNode;

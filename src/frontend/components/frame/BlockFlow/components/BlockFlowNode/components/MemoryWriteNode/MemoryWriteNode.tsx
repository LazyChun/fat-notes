import React, { useEffect, useMemo, useRef } from "react";
import styles from "./MemoryWriteNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface MemoryWriteNodeProps {
  node?: LogicFlow.MemoryWriteNode;
}

const MemoryWriteNode = (props: MemoryWriteNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { memories, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (memories.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, loading, memories.length]);

  const memoryName = useMemo(() => {
    const memoryId = node?.memoryId || "";
    if (!memoryId) return "-";
    const m = memories.find((it) => it.id === memoryId);
    return m?.name || memoryId;
  }, [memories, node?.memoryId]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.memory.common.memory")}
        </span>
        <span className={styles.value} title={memoryName}>
          {memoryName}
        </span>
      </div>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default MemoryWriteNode;

import React, { useMemo } from "react";
import styles from "./MemoryReadNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppSelector } from "reducers/store";
import { useI18n } from "hooks";

interface MemoryReadNodeProps {
  node?: LogicFlow.MemoryReadNode;
}

const MemoryReadNode = (props: MemoryReadNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const memories = useAppSelector((state) => state.ai.memories);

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

export default MemoryReadNode;

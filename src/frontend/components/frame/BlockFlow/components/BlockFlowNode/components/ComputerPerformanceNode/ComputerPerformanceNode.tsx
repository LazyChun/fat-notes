import React, { useMemo } from "react";
import styles from "./ComputerPerformanceNode.less";
import { OutputTags } from "../base";
import { useI18n } from "hooks";

interface ComputerPerformanceNodeProps {
  node?: LogicFlow.ComputerPerformanceNode;
}

const ComputerPerformanceNode = (props: ComputerPerformanceNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  const windowText = useMemo(() => {
    const t = node?.relativeTime ?? 1;
    const u = node?.relativeTimeUnit || "s";
    return `${t}${u}`;
  }, [node?.relativeTime, node?.relativeTimeUnit]);

  const summary = useMemo(() => {
    const metricsCount = (node?.metrics || []).length;
    const groupsCount = (node?.groups || []).length;
    return i18n.text("block.flow.node.computerPerformance.summary", {
      window: windowText,
      metricsCount: String(metricsCount),
      groupsCount: String(groupsCount),
    });
  }, [i18n, node?.groups, node?.metrics, windowText]);

  return (
    <div className={styles.container}>
      <div className={styles.summary}>{summary}</div>
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ComputerPerformanceNode;

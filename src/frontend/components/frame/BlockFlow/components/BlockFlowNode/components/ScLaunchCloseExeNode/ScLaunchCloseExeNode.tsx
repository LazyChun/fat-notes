import React, { useMemo } from "react";
import styles from "./ScLaunchCloseExeNode.less";

interface ScLaunchCloseExeNodeProps {
  node: LogicFlow.ScLaunchCloseExeNode;
  i18n: I18nFn;
}

const ScLaunchCloseExeNode = (props: ScLaunchCloseExeNodeProps) => {
  const { node, i18n } = props;

  const runTypeText = useMemo(() => {
    const runType = node.runType ?? "start";
    if (runType === "start" || runType === "close") {
      return i18n.text(
        `block.flow.node.config.scLaunchCloseExe.runType.${runType}`,
      );
    }
    return runType;
  }, [node.runType, i18n.locale]);

  const argsText = useMemo(() => {
    const args = node.args ?? [];
    if (args.length === 0) {
      return "-";
    }
    return args.join(" ");
  }, [node.args]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scLaunchCloseExe.runType")}
        </span>
        <span className={styles.value}>{runTypeText}</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.scLaunchCloseExe.exePath")}
        </span>
        <span className={styles.value} title={node.exePath || ""}>
          {node.exePath || "-"}
        </span>
      </div>
    </div>
  );
};

export default ScLaunchCloseExeNode;

import React from "react";
import styles from "./WaitNode.less";

interface WaitNodeProps {
  node: LogicFlow.Node;
  i18n: I18nFn;
}

const WaitNode = (props: WaitNodeProps) => {
  const { node, i18n } = props;

  const tNode = node as LogicFlow.WaitNode;
  const isRandom = tNode.waitType === "random";
  const timeDisplay =
    isRandom && tNode.randomTimeRange
      ? `${tNode.randomTimeRange[0]} - ${tNode.randomTimeRange[1]}`
      : tNode.time;

  const labelKey = isRandom
    ? "block.node.wait.randomTime"
    : "block.node.wait.waitTime";

  return (
    <div className={styles.container}>
      <div className={styles.timeFields}>
        <div className={styles.label}>{i18n.text(labelKey)}</div>
        <div className={styles.value}>
          <span className={styles.time}>{timeDisplay}</span>
          <span className={styles.unit}>
            {i18n.text(
              "block.flow.node.config.wait.timeUnit." + tNode.timeUnit,
            )}
          </span>
        </div>
      </div>
    </div>
  );
};

export default WaitNode;

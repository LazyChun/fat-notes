import React from "react";
import styles from "./ConsoleRunNode.less";
import { InputTags, OutputTags } from "../base";
import { EllipsisText } from "components";
import { useI18n } from "hooks";

interface ConsoleRunNodeProps {
  node?: LogicFlow.ConsoleRunNode;
}

const ConsoleRunNode = (props: ConsoleRunNodeProps) => {
  const { node } = props;
  const i18n = useI18n();

  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      {node?.command && (
        <div className={styles.command}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.consoleRun.command")}
          </span>
          <div className={styles.value}>
            <EllipsisText>{node.command}</EllipsisText>
          </div>
        </div>
      )}
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ConsoleRunNode;
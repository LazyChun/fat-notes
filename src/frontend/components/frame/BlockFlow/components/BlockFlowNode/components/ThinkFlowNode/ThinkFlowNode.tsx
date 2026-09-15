import React from "react";
import styles from "./ThinkFlowNode.less";
import { InputTags, OutputTags } from "../base";

interface ThinkFlowNodeProps {
  node?: LogicFlow.Node;
}

const ThinkFlowNode = (props: ThinkFlowNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ThinkFlowNode;

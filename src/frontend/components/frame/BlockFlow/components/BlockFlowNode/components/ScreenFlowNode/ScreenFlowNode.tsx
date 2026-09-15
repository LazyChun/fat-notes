import React from "react";
import styles from "./ScreenFlowNode.less";
import { InputTags, OutputTags } from "../base";

interface ScreenFlowNodeProps {
  node?: LogicFlow.Node;
}

const ScreenFlowNode = (props: ScreenFlowNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ScreenFlowNode;

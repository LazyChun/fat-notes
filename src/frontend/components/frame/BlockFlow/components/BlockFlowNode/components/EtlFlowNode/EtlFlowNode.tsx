import React from "react";
import styles from "./EtlFlowNode.less";
import { InputTags, OutputTags } from "../base";

interface EtlFlowNodeProps {
  node?: LogicFlow.Node;
}

const EtlFlowNode = (props: EtlFlowNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default EtlFlowNode;

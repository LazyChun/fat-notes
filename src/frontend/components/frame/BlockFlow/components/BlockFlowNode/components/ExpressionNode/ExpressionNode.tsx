import React from "react";
import styles from "./ExpressionNode.less";
import { InputTags, OutputTags } from "../base";

interface ExpressionNodeProps {
  node?: LogicFlow.Node;
}

const ExpressionNode = (props: ExpressionNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ExpressionNode;

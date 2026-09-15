import React from "react";
import styles from "./InToJsonNode.less";
import { InputTags, OutputTags } from "../base";

interface InToJsonNodeProps {
  node?: LogicFlow.Node;
}

const InToJsonNode = (props: InToJsonNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default InToJsonNode;

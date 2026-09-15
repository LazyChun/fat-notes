import React from "react";
import styles from "./CodeNode.less";
import { InputTags, OutputTags } from "../base";

interface CodeNodeProps {
  node?: LogicFlow.Node;
}

const CodeNode = (props: CodeNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default CodeNode;

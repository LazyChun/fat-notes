import React from "react";
import styles from "./TextNode.less";
import { InputTags, OutputTags } from "../base";

interface TextNodeProps {
  node?: LogicFlow.Node;
}

const TextNode = (props: TextNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default TextNode;

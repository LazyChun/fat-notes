import React from "react";
import styles from "./JsonToOutNode.less";
import { InputTags, OutputTags } from "../base";

interface JsonToOutNodeProps {
  node?: LogicFlow.Node;
}

const JsonToOutNode = (props: JsonToOutNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default JsonToOutNode;

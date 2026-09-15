import React from "react";
import styles from "./StartNode.less";
import { InputTags } from "../base";

interface StartNodeProps {
  node?: LogicFlow.Node;
}

const StartNode = (props: StartNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
    </div>
  );
};

export default StartNode;

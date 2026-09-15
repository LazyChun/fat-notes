import React from "react";
import styles from "./ListVarNode.less";
import { InputTags, OutputTags } from "../base";

interface ListVarNodeProps {
  node?: LogicFlow.Node;
}

const ListVarNode = (props: ListVarNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default ListVarNode;

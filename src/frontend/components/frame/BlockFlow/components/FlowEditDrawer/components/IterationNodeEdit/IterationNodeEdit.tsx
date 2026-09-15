import React from "react";
import styles from "./IterationNodeEdit.less";
import { VarsInputs, VarsOutputs, BlockLine } from "../base";
import { useFlowNode } from "hooks";
import {
  OutputFlat,
  ParallelMode,
  LoopBreak,
  LoopContinue,
} from "./components";

const IterationNodeEdit = () => {
  const { preNodes, onUpdateNode, vars, node } =
    useFlowNode<LogicFlow.IterationNode>();

  return (
    <div className={styles.container}>
      <VarsInputs
        defaultExpand={true}
        varDeletable={false}
        varAddable={false}
        preNodes={preNodes}
        nodeInfo={node}
        dataTypesRequired={[
          "arrString",
          "arrNumber",
          "arrBoolean",
          "arrTime",
          "arrObject",
        ]}
      />
      <BlockLine />
      <ParallelMode node={node} />
      <BlockLine />
      <OutputFlat node={node} />
      <BlockLine />
      <LoopBreak node={node} />
      <BlockLine />
      <LoopContinue node={node} />
      <BlockLine />
      <VarsOutputs defaultExpand={true} nodeInfo={node} />
    </div>
  );
};

export default IterationNodeEdit;

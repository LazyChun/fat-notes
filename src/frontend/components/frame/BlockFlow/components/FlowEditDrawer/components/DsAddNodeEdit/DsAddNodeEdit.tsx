import React from "react";
import styles from "./DsAddNodeEdit.less";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  DsTableSelector,
  DsColsUpdate,
  ErrorHandle,
} from "../base";
import { useFlowNode } from "hooks";
import { When } from "react-if";

const DsAddNodeEdit = () => {
  const {
    preNodes,
    vars,
    node: tNode,
    onUpdateNode,
  } = useFlowNode<LogicFlow.DsAddNode>();
  const handleSelect = (dsId: string, dsTableId: string) => {
    onUpdateNode({ ...tNode, colsUpdate: [], dsId, dsTableId });
  };
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <DsTableSelector node={tNode} onSelect={handleSelect} />
      <When condition={tNode.dsId && tNode.dsTableId}>
        <BlockLine />
        <DsColsUpdate node={tNode} vars={vars} />
      </When>
      <BlockLine />
      <VarsOutputs
        showErrorOutput={
          tNode.errorHandling &&
          tNode.errorHandling?.exceptionHandling !== "break"
        }
        editable={false}
        createOutParamsByInParams={false}
        nodeInfo={tNode}
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default DsAddNodeEdit;

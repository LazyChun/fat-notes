import React from "react";
import styles from "./DsUpdateNodeEdit.less";
import { useFlowNode, useI18n } from "hooks";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  DsTableSelector,
  DsColsUpdate,
  ErrorHandle,
  DsConditions,
} from "../base";
import { When } from "react-if";

const DsUpdateNodeEdit = () => {
  const i18n = useI18n();
  const {
    preNodes,
    vars,
    node: tNode,
    onUpdateNode,
  } = useFlowNode<LogicFlow.DsUpdateNode>();
  const handleSelect = (dsId: string, dsTableId: string) => {
    onUpdateNode({ ...tNode, colsUpdate: [], dsId, dsTableId });
  };
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <DsTableSelector onSelect={handleSelect} node={tNode} />
      <BlockLine />
      <DsConditions
        node={tNode}
        title={i18n.text("block.flow.node.dsUpdate.conditions")}
      />
      <When condition={tNode?.dsTableId && tNode?.dsId}>
        <BlockLine />
        <DsColsUpdate node={tNode} vars={vars} />
      </When>
      <BlockLine />
      <VarsOutputs
        showErrorOutput={
          tNode.errorHandling &&
          tNode.errorHandling?.exceptionHandling !== "break"
        }
        nodeInfo={tNode}
        editable={false}
        createOutParamsByInParams={false}
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default DsUpdateNodeEdit;

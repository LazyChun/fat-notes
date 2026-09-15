import React from "react";
import styles from "./DsQueryNodeEdit.less";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  DsTableSelector,
  ErrorHandle,
  DsConditions,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { DsQuerySorts, DsQueryLimit, DsQueryCols } from "./components";
import { When } from "react-if";

const DsQueryNodeEdit = () => {
  const i18n = useI18n();
  const {
    preNodes,
    onUpdateNode,
    node: tNode,
  } = useFlowNode<LogicFlow.DsQueryNode>();

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <DsTableSelector node={tNode} />
      <When condition={tNode.dsId && tNode.dsTableId}>
        <BlockLine />
        <DsQueryCols node={tNode} />
      </When>
      <BlockLine />
      <DsConditions
        node={tNode}
        title={i18n.text("block.flow.node.dsQuery.conditions")}
      />
      <BlockLine />
      <DsQuerySorts node={tNode} />
      <BlockLine />
      <DsQueryLimit node={tNode} />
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

export default DsQueryNodeEdit;

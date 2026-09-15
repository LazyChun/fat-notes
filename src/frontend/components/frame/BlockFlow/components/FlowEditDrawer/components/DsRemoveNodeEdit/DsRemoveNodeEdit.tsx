import React, { useContext } from "react";
import styles from "./DsRemoveNodeEdit.less";
import { FlowNodeContext } from "contexts";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  DsTableSelector,
  ErrorHandle,
  DsConditions,
} from "../base";
import { useFlowNode, useI18n } from "hooks";

const DsRemoveNodeEdit = () => {
  const { node } = useContext(FlowNodeContext);
  const i18n = useI18n();
  const { preNodes } = useFlowNode<LogicFlow.DsRemoveNode>();
  const tNode = node as LogicFlow.DsRemoveNode;
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <DsTableSelector node={tNode} />
      <BlockLine />
      <DsConditions
        node={tNode}
        title={i18n.text("block.flow.node.dsDelete.conditions")}
      />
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

export default DsRemoveNodeEdit;

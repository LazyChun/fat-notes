import React from "react";
import styles from "./ScMouseMoveNodeEdit.less";
import {
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  ActionsAfterDone,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { MoveToPos, RandomOffset, MoveType } from "./components";

const ScMouseMoveNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScMouseMoveNode>();

  return (
    <div className={styles.container}>
      <VarsInputs
        dataTypesRequired={["number"]}
        defaultExpand={true}
        dataTypeEditable={false}
        preNodes={preNodes}
        nodeInfo={node}
      />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scMouseMove.title")}
      >
        <FatForm className={styles.form}>
          <MoveToPos />
          <RandomOffset />
          <MoveType />
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <ActionsAfterDone />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        nodeInfo={node}
        editable={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
        showErrorOutput={
          node.errorHandling &&
          node.errorHandling?.exceptionHandling !== "break"
        }
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default ScMouseMoveNodeEdit;

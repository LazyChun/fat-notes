import React from "react";
import styles from "./ScMouseClickNodeEdit.less";
import {
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  ActionsAfterDone,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import {
  MouseButton,
  ClickType,
  PosType,
  CustomPos,
  Modifiers,
} from "./components";
import { FatForm } from "components";

const ScMouseClickNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScMouseClickNode>();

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
        title={i18n.text("block.flow.node.config.scMouseClick.title")}
      >
        <FatForm className={styles.form}>
          <MouseButton />
          <ClickType />
          <PosType />
          <CustomPos />
          <Modifiers />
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

export default ScMouseClickNodeEdit;

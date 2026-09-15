import React from "react";
import styles from "./ScInputNodeEdit.less";
import {
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  ActionsAfterDone,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { TextInput, Interval, PasteMode, RepeatCount } from "./components";
import { FatForm } from "components";

const ScInputNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScInputNode>();
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scInput.settings")}
      >
        <FatForm className={styles.form}>
          <TextInput />
          <Interval />
          <PasteMode />
          <RepeatCount />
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

export default ScInputNodeEdit;

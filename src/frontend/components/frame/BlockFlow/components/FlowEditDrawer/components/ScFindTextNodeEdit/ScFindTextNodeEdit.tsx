import React from "react";
import styles from "./ScFindTextNodeEdit.less";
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
  TargetText,
  Region,
  Lang,
  Similarity,
  FindType,
  Interval,
  Timeout,
  MouseAction,
  MousePos,
} from "./components";
import { FatForm } from "components";

const ScFindTextNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScFindTextNode>();
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindText.settings")}
      >
        <FatForm className={styles.form}>
          <TargetText />
          <Region />
          <Lang />
          <Similarity />
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindText.timesAndInterval")}
      >
        <FatForm className={styles.form}>
          <FindType />
          <Interval />
          <Timeout />
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindText.actionAfterFound")}
      >
        <FatForm className={styles.form}>
          <MouseAction />
          <MousePos />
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

export default ScFindTextNodeEdit;

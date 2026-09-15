import React from "react";
import styles from "./ScFindImgNodeEdit.less";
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
  ImagePath,
  Region,
  Similarity,
  FindType,
  Interval,
  Timeout,
  MouseAction,
  MousePos,
  Offset,
} from "./components";
import { FatForm } from "components";

const ScFindImgNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScFindImgNode>();
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindImg.settings")}
      >
        <FatForm className={styles.form}>
          <ImagePath />
          <Region />
          <Similarity />
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindImg.timesAndInterval")}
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
        title={i18n.text("block.flow.node.config.scFindImg.actionAfterFound")}
      >
        <FatForm className={styles.form}>
          <MouseAction />
          <MousePos />
          <Offset />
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

export default ScFindImgNodeEdit;

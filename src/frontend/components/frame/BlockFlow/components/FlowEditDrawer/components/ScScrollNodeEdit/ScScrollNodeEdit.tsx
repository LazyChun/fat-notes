import React from "react";
import styles from "./ScScrollNodeEdit.less";
import {
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  ActionsAfterDone,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import {
  Amount,
  Direction,
  Orientation,
  ScrollDuration,
  ScrollType,
} from "./components";

const ScScrollNodeEdit = () => {
  const i18n = useI18n();
  const { node } = useFlowNode<LogicFlow.ScScrollNode>();

  return (
    <div className={styles.container}>
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scScroll.title")}
      >
        <FatForm className={styles.form}>
          <ScrollType />
          <ScrollDuration />
          <Orientation />
          <Direction />
          <Amount />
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

export default ScScrollNodeEdit;

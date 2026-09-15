import React from "react";
import styles from "./ScWriteToClipboardNodeEdit.less";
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
import { When } from "react-if";
import { WriteType, WriteText, FilePath } from "./components";

const ScWriteToClipboardNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScWriteToClipboardNode>();

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scWriteToClipboard.title")}
      >
        <FatForm className={styles.form}>
          <WriteType />
          <When condition={(node.writeType || "text") === "text"}>
            <WriteText />
          </When>
          <When condition={node.writeType === "file"}>
            <FilePath />
          </When>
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

export default ScWriteToClipboardNodeEdit;


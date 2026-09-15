import React from "react";
import styles from "./ScScreenshotNodeEdit.less";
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
  ScreenshotType,
  SavePath,
  Region,
  SaveToClipboard,
} from "./components";
import { FatForm } from "components";

const ScScreenshotNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node } = useFlowNode<LogicFlow.ScScreenshotNode>();

  // Show region config only when screenshotType is "custom"
  const showRegion = node.screenshotType === "custom";

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scScreenshot.settings")}
      >
        <FatForm className={styles.form}>
          <ScreenshotType />
          <SavePath />
          {showRegion && <Region />}
          <SaveToClipboard />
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

export default ScScreenshotNodeEdit;

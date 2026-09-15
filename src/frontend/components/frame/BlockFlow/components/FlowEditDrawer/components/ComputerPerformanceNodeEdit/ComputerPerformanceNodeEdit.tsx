import React, { useEffect } from "react";
import styles from "./ComputerPerformanceNodeEdit.less";
import { Divider } from "antd";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { GroupsEditor, MetricsEditor, WindowSetting } from "./components";
import { flow as flowUtils } from "utils";

const ComputerPerformanceNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.ComputerPerformanceNode>();

  const showErrorOutput =
    node.errorHandling && node.errorHandling?.exceptionHandling !== "break";

  useEffect(() => {
    const nextOutParams = flowUtils.syncComputerPerformanceOutParams(node);
    const curOutParams = node.outParams || [];

    const toSig = (p: LogicFlow.OutParam) =>
      [
        p.id,
        p.parentId || "",
        p.name || "",
        p.fieldKey || "",
        p.dataType || "",
        (p.path || []).join("."),
      ].join("|");

    const same =
      curOutParams.length === nextOutParams.length &&
      curOutParams.every((p, idx) => toSig(p) === toSig(nextOutParams[idx]));

    if (!same) {
      onUpdateNode({ id: node.id, outParams: nextOutParams });
    }
  }, [node, onUpdateNode]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.computerPerformance.title")}
      >
        <FatForm className={styles.form}>
          <WindowSetting />

          <Divider style={{ margin: "8px 0" }} />

          <MetricsEditor />

          <Divider style={{ margin: "8px 0" }} />

          <GroupsEditor />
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
        showErrorOutput={showErrorOutput}
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default ComputerPerformanceNodeEdit;

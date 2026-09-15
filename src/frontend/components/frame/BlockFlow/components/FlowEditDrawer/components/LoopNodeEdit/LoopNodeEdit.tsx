import React from "react";
import styles from "./LoopNodeEdit.less";
import {
  LoopBreak,
  LoopContinue,
  LoopCron,
  LoopTimes,
  LoopType,
} from "./components";
import { VarsInputs, VarsOutputs, BlockLine } from "../base";
import { useFlowNode, useI18n } from "hooks";

// 循环节点配置
const LoopNodeEdit = () => {
  const { preNodes, vars, node: tNode } = useFlowNode<LogicFlow.LoopNode>();
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <VarsInputs
        title={i18n.text("block.flow.node.loop.input.title")}
        hint={i18n.text("block.flow.node.loop.input.hint")}
        defaultExpand={true}
        preNodes={preNodes}
        nodeInfo={tNode}
      />
      <BlockLine />
      <LoopTimes node={tNode} />
      <BlockLine />
      <LoopType node={tNode} vars={vars} />
      <BlockLine />
      <LoopCron node={tNode} />
      <BlockLine />
      <LoopBreak node={tNode} />
      <BlockLine />
      <LoopContinue node={tNode} />
      <BlockLine />
      <VarsOutputs defaultExpand={true} nodeInfo={tNode} />
    </div>
  );
};

export default LoopNodeEdit;

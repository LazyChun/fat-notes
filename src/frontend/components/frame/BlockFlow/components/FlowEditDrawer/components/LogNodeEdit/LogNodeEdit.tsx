import React from "react";
import styles from "./LogNodeEdit.less";
import { useFlowNode } from "hooks";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { LogOutput } from "./components";

interface LogNodeEditProps {}

// log点配置
const LogNodeEdit = (props: LogNodeEditProps) => {
  const { preNodes, vars, node } = useFlowNode<LogicFlow.LogNode>();
  // 强制转换
  const tNode = node as LogicFlow.LogNode;
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <LogOutput vars={vars} node={tNode} />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        nodeInfo={tNode}
        createOutParamsByInParams={false}
        editable={false}
        showFieldKey={false}
      />
    </div>
  );
};

export default LogNodeEdit;

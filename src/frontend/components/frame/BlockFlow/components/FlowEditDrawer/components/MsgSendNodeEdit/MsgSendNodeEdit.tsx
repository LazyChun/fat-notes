import React, { useContext } from "react";
import styles from "./MsgSendNodeEdit.less";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { MsgSendConent } from "./components";
import { useFlowNode } from "hooks";
import { FlowNodeContext } from "contexts";

interface MsgSendNodeEditProps {}

// 输出点配置
const MsgSendNodeEdit = (props: MsgSendNodeEditProps) => {
  const { node } = useContext(FlowNodeContext);
  const { preNodes, onUpdateNode, vars } = useFlowNode();
  // 强制转换
  const tNode = node as LogicFlow.MsgSendNode;
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <MsgSendConent vars={vars} node={tNode} onUpdateNode={onUpdateNode} />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        editable={false}
        nodeInfo={tNode}
        showTitle={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
      />
    </div>
  );
};

export default MsgSendNodeEdit;

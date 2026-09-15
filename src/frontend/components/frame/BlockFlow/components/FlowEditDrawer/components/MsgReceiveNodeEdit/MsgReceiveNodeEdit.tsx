import React, { useContext } from "react";
import styles from "./MsgReceiveNodeEdit.less";
import { useFlowNode } from "hooks";
import { FlowNodeContext } from "contexts";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { MsgCode } from "./components";

interface MsgReceiveNodeEditProps {}

// 接收消息配置
const MsgReceiveNodeEdit = (props: MsgReceiveNodeEditProps) => {
  const { node } = useContext(FlowNodeContext);
  const { preNodes, onUpdateNode, vars } =
    useFlowNode<LogicFlow.MsgReceiveNode>();
  // 强制转换
  const tNode = node as LogicFlow.MsgReceiveNode;
  const handleCodeChange = (value: string) => {
    onUpdateNode({ ...tNode, msgCode: value });
  };
  return (
    <div className={styles.container}>
      <VarsInputs
        dataTypesRequired={["string", "number"]}
        defaultExpand={true}
        preNodes={preNodes}
        nodeInfo={tNode}
      />
      <BlockLine />
      <MsgCode
        vars={vars}
        msgCode={tNode.msgCode}
        onMsgCodeChange={handleCodeChange}
      />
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

export default MsgReceiveNodeEdit;

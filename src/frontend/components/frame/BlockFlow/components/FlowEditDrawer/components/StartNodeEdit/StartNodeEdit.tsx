import React, { useContext } from "react";
import { FlowNodeContext } from "contexts";
import styles from "./StartNodeEdit.less";
import { VarsInputs } from "../base";
import { useFlowNode, useI18n } from "hooks";

interface StartNodeEditProps {}

// 开始节点配置
const StartNodeEdit = (props: StartNodeEditProps) => {
  const { node } = useContext(FlowNodeContext);
  const i18n = useI18n();
  // 强制转换
  const tNode = node as LogicFlow.StartNode;
  const { preNodes } = useFlowNode();
  return (
    <div className={styles.container}>
      <VarsInputs
        nodeInfo={tNode}
        emptyTxt={i18n.text("block.flow.node.vars.empty.stratNode.hint")}
        preNodes={preNodes}
        defaultExpand={true}
      />
    </div>
  );
};

export default StartNodeEdit;

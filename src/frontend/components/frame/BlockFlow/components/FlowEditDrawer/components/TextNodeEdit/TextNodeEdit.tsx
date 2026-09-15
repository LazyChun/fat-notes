import React, { useContext } from "react";
import { FlowNodeContext } from "contexts";
import styles from "./TextNodeEdit.less";
import { VarsInputs, BlockLine } from "../base";
import { useFlowNode } from "hooks";
import { TextFormat, TextOutput, TextSplit } from "./components";

interface TextNodeEditProps {}

// 文本节点配置
const TextNodeEdit = (props: TextNodeEditProps) => {
  const { node } = useContext(FlowNodeContext);
  // 强制转换
  const tNode = node as LogicFlow.TextNode;
  const { preNodes, onUpdateNode, vars } = useFlowNode<LogicFlow.TextNode>();
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <TextFormat vars={vars} />
      <BlockLine />
      <TextSplit />
      <BlockLine />
      <TextOutput />
    </div>
  );
};

export default TextNodeEdit;

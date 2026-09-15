import React, { useContext } from "react";
import styles from "./OutNodeEdit.less";
import {
  OutDisplayMode,
  OutFilePath,
  OutType,
  TextContent,
} from "./components";
import { useFlowNode, useI18n } from "hooks";
import { FlowNodeContext } from "contexts";
import { VarsInputs, BlockLine, FlowCollapse } from "../base";

interface OutNodeEditProps {}

// 输出点配置
const OutNodeEdit = (props: OutNodeEditProps) => {
  const { node, flowConf } = useContext(FlowNodeContext);
  const i18n = useI18n();
  const { preNodes, onUpdateNode, vars } = useFlowNode<LogicFlow.CodeNode>();
  // 强制转换
  const tNode = node as LogicFlow.OutNode;
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <FlowCollapse
        defaultExpand
        title={i18n.text("block.flow.node.config.text.output.out.title")}
      >
        <div>
          <OutType inParams={node.inParams} />
          <TextContent
            vars={vars}
            outType={tNode.contentType}
            inParams={node.inParams}
          />
          <OutDisplayMode />
          <OutFilePath />
        </div>
      </FlowCollapse>
    </div>
  );
};

export default OutNodeEdit;

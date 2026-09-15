import React, { useEffect } from "react";
import styles from "./BasicFlowNodeEdit.less";
import { useFlowNode } from "hooks";
import { VarsInputs, BlockLine, VarsOutputs, ErrorIgnore } from "../../base";

interface BasicFlowNodeEditProps {}

const BasicFlowNodeEdit = (props: BasicFlowNodeEditProps) => {
  const { onUpdateNode, node, preNodes } = useFlowNode<LogicFlow.FlowNode>();

  return (
    <div className={styles.container}>
      <VarsInputs
        defaultExpand={true}
        nodeInfo={node}
        preNodes={preNodes}
        varAddable={false}
        dataTypeEditable={false}
        varDeletable={false}
        nameEditable={false}
      />
      <BlockLine />
      <VarsOutputs
        nodeInfo={node}
        defaultExpand={true}
        varChildAddable={false}
        createOutParamsByInParams={false}
        showErrorOutput={node?.enableErrorIgnore}
        editable={false}
        showFieldKey={false}
      />
      <BlockLine />
      <ErrorIgnore />
    </div>
  );
};

export default BasicFlowNodeEdit;

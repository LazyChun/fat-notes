import React, { useContext, useEffect, useMemo } from "react";
import styles from "./InToJsonNodeEdit.less";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { FlowNodeContext } from "contexts";
import { useFlowNode, useI18n } from "hooks";

const InToJsonNodeEdit = () => {
  const { node, flowConf } = useContext(FlowNodeContext);
  const i18n = useI18n();
  // 强制转换
  const tNode = node as LogicFlow.InToJson;
  const nodes = flowConf.nodes;
  const { preNodes, onUpdateNode } = useFlowNode();
  return (
    <div className={styles.container}>
      <VarsInputs
        hint={i18n.text("block.flow.node.config.inToJson.input.hint")}
        varAddable={false}
        defaultExpand={true}
        preNodes={preNodes}
        showTitle={false}
        varDeletable={false}
        onlyShowValue={true}
        nodeInfo={tNode}
      />
      <BlockLine />
      <VarsOutputs
        nodeInfo={tNode}
        createOutParamsByInParams={false}
        tipObjs={[]}
        editable={false}
        showTitle={false}
        defaultExpand={true}
        varChildAddable={false}
        showFieldKey={false}
      />
    </div>
  );
};

export default InToJsonNodeEdit;

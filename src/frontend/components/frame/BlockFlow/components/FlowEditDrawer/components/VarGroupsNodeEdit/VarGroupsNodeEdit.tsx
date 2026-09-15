import React, { useContext, useEffect, useMemo } from "react";
import styles from "./VarGroupsNodeEdit.less";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { FlowNodeContext } from "contexts";
import { useFlowNode, useI18n } from "hooks";
import { VarGroups } from "./components";
import { basic } from "utils";

const VarGroupsNodeEdit = () => {
  const { node, flowConf } = useContext(FlowNodeContext);
  const i18n = useI18n();
  const { preNodes, onUpdateNode, vars } =
    useFlowNode<LogicFlow.VarGroupsNode>();
  // 强制转换
  const tNode = node as LogicFlow.VarGroupsNode;
  useEffect(() => {
    const newOutParms: LogicFlow.OutParams = tNode.groups.map((group) => {
      const inParam = tNode.inParams.find(
        (inParam) => inParam.id === group.inParamIds[0]
      );
      const oId = basic.uuid();
      return {
        id: oId,
        name: group.name,
        path: [oId],
        varRef: { paramId: group.id, varType: "varGroup", nodeId: tNode.id },
        dataType: inParam?.dataType || "string",
      };
    });
    onUpdateNode({ ...tNode, outParams: newOutParms });
  }, [tNode.groups, tNode.inParams]);
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <VarGroups
        vars={vars}
        groups={tNode.groups}
        node={tNode}
        onUpdateNode={onUpdateNode}
      />
      <BlockLine />
      <VarsOutputs
        editable={false}
        defaultExpand={true}
        nodeInfo={tNode}
        showTitle={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
      />
    </div>
  );
};

export default VarGroupsNodeEdit;

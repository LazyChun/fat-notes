import React, { useContext, useEffect, useMemo } from "react";
import styles from "./JsonToOutNodeEdit.less";
import { FlowNodeContext } from "contexts";
import { useFlowNode, useI18n } from "hooks";
import { VarsInputs, BlockLine, VarsOutputs } from "../base";
import { isEmpty } from "lodash";
import { basic, flow } from "utils";

const JsonToOutNodeEdit = () => {
  const { node, flowConf } = useContext(FlowNodeContext);
  const i18n = useI18n();
  // 强制转换
  const tNode = node as LogicFlow.JsonToOut;
  const nodes = flowConf.nodes;
  const { preNodes, onUpdateNode } = useFlowNode();

  useEffect(() => {
    const outId = basic.uuid();
    onUpdateNode({
      ...node,
      // 如果没有输入变量，初始化生成一个
      inParams: isEmpty(node.inParams)
        ? [
            {
              id: basic.uuid(),
              dataType: "object",
            },
          ]
        : node.inParams,
      // 如果没有输出变量，初始化生成一个
      outParams: isEmpty(node.outParams)
        ? [
            {
              id: outId,
              dataType: "object",
              path: [outId],
            },
          ]
        : node.outParams,
    });
  }, [node.inParams, node.outParams]);

  const tipObjs = useMemo(() => {
    return node.inParams.map((item) => {
      if (item.value === flow.VAR_PARAM_FLAG) {
        const varRef = item.varRef;
        const refNode = nodes.find((item) => item.id === varRef.nodeId);
        const outParam = refNode.outParams?.find(
          (item) => item.id === varRef.paramId
        );
        if (outParam.mockData) {
          return outParam.mockData || "";
        }
      }
      return String(item.value);
    });
  }, [node.inParams, nodes]);

  return (
    <div className={styles.container}>
      <VarsInputs
        hint={i18n.text("block.flow.node.config.jsonToOut.inputHint")}
        varAddable={false}
        defaultExpand={true}
        preNodes={preNodes}
        nodeInfo={tNode}
        showTitle={false}
        varDeletable={false}
        onlyShowValue={true}
        dataTypeEditable={false}
        dataTypesRequired={["string"]}
      />
      <BlockLine />
      <VarsOutputs
        hint={i18n.text("block.flow.node.config.jsonToOut.outputHint")}
        defaultExpand={true}
        nodeInfo={tNode}
        tipObjs={tipObjs}
        createOutParamsByInParams={false}
      />
    </div>
  );
};

export default JsonToOutNodeEdit;

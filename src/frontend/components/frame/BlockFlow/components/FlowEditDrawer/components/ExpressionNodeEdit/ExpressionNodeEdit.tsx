import React, { useEffect, useMemo } from "react";
import styles from "./ExpressionNodeEdit.less";
import { VarsInputs, BlockLine, VarsOutputs, ErrorHandle } from "../base";
import { useFlowNode } from "hooks";
import { ExpressionVars, ExpressionEquations } from "./components";
import { When } from "react-if";

const ExpressionNodeEdit = () => {
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.ExpressionNode>();

  // Check if there's any expressionVar with valueType 'equation'
  const hasEquationTypeVar = useMemo(() => {
    return (
      node?.expressionVars?.some((v) => v.valueType === "equation") ?? false
    );
  }, [node?.expressionVars]);

  useEffect(() => {
    const newOutParams = node?.expressionVars?.map((item) => {
      return {
        id: item.id,
        name: item.indexName + "-" + item.name,
        dataType: "number",
        path: [item.id],
      };
    });
    onUpdateNode({ ...node, outParams: newOutParams });
  }, [node.expressionVars]);

  return (
    <div className={styles.container}>
      <VarsInputs
        defaultExpand={true}
        preNodes={preNodes}
        dataTypeEditable={false}
        dataTypesRequired={["number"]}
        nodeInfo={node}
      />
      <BlockLine />
      <ExpressionVars />
      <When condition={hasEquationTypeVar}>
        <BlockLine />
        <ExpressionEquations />
      </When>
      <BlockLine />
      <VarsOutputs
        nodeInfo={node}
        defaultExpand={true}
        varChildAddable={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
        showErrorOutput={
          node.errorHandling &&
          node.errorHandling?.exceptionHandling !== "break"
        }
        editable={false}
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default ExpressionNodeEdit;

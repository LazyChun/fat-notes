import React, { useMemo } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { useFlowNode } from "hooks";
import { chars, basic } from "utils";
import { When } from "react-if";

// Maximum allowed expressions + equations
const MAX_TOTAL_COUNT = 20;

const AddExpressionVarBtn = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ExpressionNode>();

  // Calculate total count of expressionVars and equations
  const totalCount = useMemo(() => {
    const varsCount = node?.expressionVars?.length || 0;
    const equationsCount = node?.equations?.length || 0;
    return varsCount + equationsCount;
  }, [node?.expressionVars?.length, node?.equations?.length]);

  // Get the next available alphabet character for indexName
  const nextIndexName = useMemo(() => {
    const usedIndexNames = node?.expressionVars?.map((v) => v.indexName) || [];
    return chars.getNextAToZChar(usedIndexNames);
  }, [node?.expressionVars]);

  // Generate next expression name like expression1, expression2, etc.
  const nextExpressionName = useMemo(() => {
    const existingNames = node?.expressionVars?.map((v) => v.name) || [];
    let index = existingNames.length + 1;
    let name = `expression${index}`;
    while (existingNames.includes(name)) {
      index++;
      name = `expression${index}`;
    }
    return name;
  }, [node?.expressionVars]);

  // Handle add new expression variable
  const handleAdd = () => {
    const newVar: LogicFlow.ExpressionVar = {
      id: basic.uuid(),
      name: nextExpressionName,
      dataType: "number",
      indexName: nextIndexName,
      valueType: "var",
    };
    const newEVars = [...(node?.expressionVars || []), newVar];
    onUpdateNode({ ...node, expressionVars: newEVars });
  };

  return (
    <When condition={totalCount < MAX_TOTAL_COUNT}>
      <Icon button size={20} type={IconType.ADD} onClick={handleAdd} />
    </When>
  );
};

export default AddExpressionVarBtn;

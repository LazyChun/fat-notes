import React, { useMemo } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { useFlowNode } from "hooks";
import { basic } from "utils";
import { When } from "react-if";

// Maximum allowed expressions + equations
const MAX_TOTAL_COUNT = 20;

const AddEquationBtn = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ExpressionNode>();

  // Calculate total count of expressionVars and equations
  const totalCount = useMemo(() => {
    const varsCount = node?.expressionVars?.length || 0;
    const equationsCount = node?.equations?.length || 0;
    return varsCount + equationsCount;
  }, [node?.expressionVars?.length, node?.equations?.length]);

  // Generate next equation name
  const nextEquationName = useMemo(() => {
    const existingNames = node?.equations?.map((eq) => eq.name) || [];
    let index = existingNames.length + 1;
    let name = `Equation${index}`;
    while (existingNames.includes(name)) {
      index++;
      name = `Equation${index}`;
    }
    return name;
  }, [node?.equations]);

  // Handle add new equation
  const handleAdd = () => {
    const newEquation: LogicFlow.ExpressionEquation = {
      id: basic.uuid(),
      name: nextEquationName,
      value: "",
    };
    const newEquations = [...(node?.equations || []), newEquation];
    onUpdateNode({ ...node, equations: newEquations });
  };

  return (
    <When condition={totalCount < MAX_TOTAL_COUNT}>
      <Icon button size={20} type={IconType.ADD} onClick={handleAdd} />
    </When>
  );
};

export default AddEquationBtn;

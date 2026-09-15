import React, { useMemo, useCallback, useRef } from "react";
import styles from "./ExpressionEquations.less";
import { FlowCollapse } from "../../../base";
import { AddEquationBtn, ExpressionEquation } from "./components";
import { useI18n, useFlowNode } from "hooks";

const ExpressionEquations = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ExpressionNode>();

  // Use ref to always access the latest node value in callbacks
  const nodeRef = useRef(node);
  nodeRef.current = node;

  // Calculate total count of expressionVars and equations
  const totalCount = useMemo(() => {
    const varsCount = node?.expressionVars?.length || 0;
    const equationsCount = node?.equations?.length || 0;
    return varsCount + equationsCount;
  }, [node?.expressionVars?.length, node?.equations?.length]);

  // Can delete only if total count > 1
  const canDeleteEquation = useMemo(() => {
    return totalCount > 1;
  }, [totalCount]);

  // Memoize expressionVars to avoid creating new array reference
  const expressionVars = useMemo(() => {
    return node?.expressionVars || [];
  }, [node?.expressionVars]);

  // Update equation - use nodeRef to avoid stale closure
  const handleUpdateEquation = useCallback(
    (newEquation: LogicFlow.ExpressionEquation) => {
      const currentNode = nodeRef.current;
      const newEquations =
        currentNode?.equations?.map((item) =>
          item.id === newEquation.id ? newEquation : item
        ) || [];
      onUpdateNode({ ...currentNode, equations: newEquations });
    },
    [onUpdateNode]
  );

  // Delete equation - use nodeRef to avoid stale closure
  const handleDelete = useCallback(
    (id: string) => {
      if (!canDeleteEquation) return;
      const currentNode = nodeRef.current;
      const newEquations =
        currentNode?.equations?.filter((item) => item.id !== id) || [];
      onUpdateNode({ ...currentNode, equations: newEquations });
    },
    [onUpdateNode, canDeleteEquation]
  );

  // Check if equation name is duplicate
  const isNameDuplicate = useCallback((name: string, currentId: string) => {
    const currentNode = nodeRef.current;
    return (
      currentNode?.equations?.some(
        (eq) => eq.name === name && eq.id !== currentId
      ) ?? false
    );
  }, []);

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.expression.equations.title")}
      suffix={<AddEquationBtn />}
    >
      <div className={styles.container}>
        {node?.equations?.map((item) => {
          return (
            <ExpressionEquation
              key={item.id}
              equation={item}
              vars={vars}
              eVars={expressionVars}
              canDelete={canDeleteEquation}
              onUpdateEquation={handleUpdateEquation}
              onDelete={handleDelete}
              isNameDuplicate={isNameDuplicate}
            />
          );
        })}
      </div>
    </FlowCollapse>
  );
};

export default ExpressionEquations;

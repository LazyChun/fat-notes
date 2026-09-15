import React, { useMemo } from "react";
import styles from "./ExpressionVars.less";
import { FlowCollapse } from "../../../base";
import { AddExpressionVarBtn, ExpressionVar } from "./components";
import { useI18n, useFlowNode } from "hooks";

// 表达式变量
const ExpressionVars = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ExpressionNode>();

  // Calculate total count of expressionVars and equations
  const totalCount = useMemo(() => {
    const varsCount = node?.expressionVars?.length || 0;
    const equationsCount = node?.equations?.length || 0;
    return varsCount + equationsCount;
  }, [node?.expressionVars?.length, node?.equations?.length]);

  // Can delete only if total count > 1
  const canDeleteVar = useMemo(() => {
    return totalCount > 1;
  }, [totalCount]);

  // 更新变量
  const handleUpdateEVar = (newVar: LogicFlow.ExpressionVar) => {
    const newEVars =
      node?.expressionVars?.map((item) =>
        item.id === newVar.id ? newVar : item
      ) || [];
    onUpdateNode({ ...node, expressionVars: newEVars });
  };

  // 删除变量
  const handleDeleteVar = (id: string) => {
    if (!canDeleteVar) return;
    const newEVars =
      node?.expressionVars?.filter((item) => item.id !== id) || [];
    onUpdateNode({ ...node, expressionVars: newEVars });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.expression.title")}
      suffix={<AddExpressionVarBtn />}
    >
      <div className={styles.container}>
        {node?.expressionVars?.map((item) => {
          return (
            <ExpressionVar
              key={item.id}
              vars={vars}
              eVar={item}
              canDelete={canDeleteVar}
              onDelete={handleDeleteVar}
              onUpdateVar={handleUpdateEVar}
            />
          );
        })}
      </div>
    </FlowCollapse>
  );
};

export default ExpressionVars;

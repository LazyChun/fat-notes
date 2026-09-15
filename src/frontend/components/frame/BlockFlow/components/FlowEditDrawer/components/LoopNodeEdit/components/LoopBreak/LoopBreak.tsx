import React, { useMemo } from "react";
import { BasicConditions } from "../../../base";
import { useFlowNode, useI18n } from "hooks";

interface LoopBreakProps {
  node: LogicFlow.LoopNode;
}

const LoopBreak = (props: LoopBreakProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode, vars } = useFlowNode<LogicFlow.LoopNode>();
  const conditionVars = useMemo(() => {
    if (!node.customLoopItems || node.customLoopItems.length === 0) return vars;
    const newVars = [...vars];
    if (!newVars.some((v) => v.name === "[x]")) {
      newVars.push({ id: "item", name: "[x]", dataType: "object" });
    }
    if (!newVars.some((v) => v.name === "[x].index")) {
      newVars.push({ id: "index", name: "[x].index", dataType: "number" });
    }
    return newVars;
  }, [node.customLoopItems, vars]);
  // 添加条件
  const hanldeAdd = (newCondition: LogicFlow.DsCondition) => {
    onUpdateNode({
      ...node,
      breakConditions: [...node.breakConditions, newCondition],
    });
  };
  const handleDelete = (id: string) => {
    onUpdateNode({
      ...node,
      breakConditions:
        node?.breakConditions?.filter((item) => item.id !== id) || [],
    });
  };
  const handleUpdateLogicOperation = (value: string) => {
    onUpdateNode({
      ...node,
      breakConditionsLogicOperation: value,
    });
  };
  const handleUpdateCondition = (conditon: LogicFlow.DsCondition) => {
    onUpdateNode({
      ...node,
      breakConditions:
        node?.breakConditions.map((item) => {
          if (item.id === conditon.id) {
            return conditon;
          }
          return item;
        }) || [],
    });
  };
  const handleUpdateConditions = (conditons: LogicFlow.DsCondition[]) => {
    onUpdateNode({
      ...node,
      breakConditions: conditons || [],
    });
  };
  return (
    <BasicConditions
      title={i18n.text("block.flow.node.loop.loopBreak.title")}
      hint={i18n.text("block.flow.node.loop.loopBreak.hint")}
      vars={conditionVars}
      defaultExpand={!!node.breakConditions?.length}
      conditions={node.breakConditions}
      conditionsLogicOperation={node.breakConditionsLogicOperation}
      onAdd={hanldeAdd}
      onDeleteCondition={handleDelete}
      onUpdateLogicOperation={handleUpdateLogicOperation}
      onUpdateCondition={handleUpdateCondition}
      onUpdateConditions={handleUpdateConditions}
    />
  );
};

export default LoopBreak;

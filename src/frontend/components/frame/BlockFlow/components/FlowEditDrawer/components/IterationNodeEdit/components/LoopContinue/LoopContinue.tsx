import React, { useMemo } from "react";
import { BasicConditions } from "../../../base";
import { useFlowNode, useI18n } from "hooks";

interface LoopContinueProps {
  node: LogicFlow.IterationNode;
}

const LoopContinue = (props: LoopContinueProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode, vars } = useFlowNode<LogicFlow.IterationNode>();

  const conditionVars = useMemo(() => {
    const newVars = [...vars];
    if (!newVars.some((v) => v.name === "[x]")) {
      newVars.push({ id: "item", name: "[x]", dataType: "object" });
    }
    if (!newVars.some((v) => v.name === "[x].index")) {
      newVars.push({ id: "index", name: "[x].index", dataType: "number" });
    }
    return newVars;
  }, [vars]);

  // 添加条件
  const hanldeAdd = (newCondition: LogicFlow.DsCondition) => {
    onUpdateNode({
      ...node,
      continueConditions: [...node.continueConditions, newCondition],
    });
  };
  const handleDelete = (id: string) => {
    onUpdateNode({
      ...node,
      continueConditions:
        node?.continueConditions?.filter((item) => item.id !== id) || [],
    });
  };
  const handleUpdateLogicOperation = (value: string) => {
    onUpdateNode({
      ...node,
      continueConditionsLogicOperation: value,
    });
  };
  const handleUpdateCondition = (conditon: LogicFlow.DsCondition) => {
    onUpdateNode({
      ...node,
      continueConditions:
        node?.continueConditions.map((item) => {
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
      continueConditions: conditons || [],
    });
  };
  return (
    <BasicConditions
      title={i18n.text("block.flow.node.loop.loopContinue.title")}
      hint={i18n.text("block.flow.node.loop.loopContinue.hint")}
      vars={conditionVars}
      conditions={node.continueConditions}
      defaultExpand={!!node.continueConditions?.length}
      conditionsLogicOperation={node.continueConditionsLogicOperation}
      onAdd={hanldeAdd}
      onDeleteCondition={handleDelete}
      onUpdateLogicOperation={handleUpdateLogicOperation}
      onUpdateCondition={handleUpdateCondition}
      onUpdateConditions={handleUpdateConditions}
    />
  );
};

export default LoopContinue;

import React, { useMemo } from "react";
import { useFlowNode } from "hooks";
import { useI18n } from "hooks";
import { BasicConditions } from "../../../base";
import { head, keysIn } from "lodash";
import { text } from "utils";

const FilterConditions = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, preNodes } = useFlowNode<LogicFlow.ListVarNode>();

  const handleUpdateCondition = (condition: LogicFlow.DsCondition) => {
    const conditions = (node.conditions || []).map((c) =>
      c.id === condition.id ? condition : c
    );
    onUpdateNode({ ...node, conditions });
  };

  const handleDeleteCondition = (conditionId: string) => {
    const conditions = (node.conditions || []).filter(
      (c) => c.id !== conditionId
    );
    onUpdateNode({ ...node, conditions });
  };

  const handleAddCondition = (newCondition: LogicFlow.DsCondition) => {
    const conditions = [...(node.conditions || []), newCondition];
    onUpdateNode({ ...node, conditions });
  };

  const handleUpdateLogicOperation = (value: string) => {
    onUpdateNode({ ...node, conditionsLogicOperation: value });
  };

  const handleUpdateConditions = (newConditions: LogicFlow.DsCondition[]) => {
    onUpdateNode({ ...node, conditions: newConditions });
  };

  const vars = useMemo(() => {
    const arrParam = head(node.inParams);
    if (arrParam.dataType === "arrObject") {
      const preNode = preNodes.find(
        (item) => item.id === arrParam.varRef?.nodeId
      );
      const outParam = preNode?.outParams?.find(
        (p: LogicFlow.OutParam) => p.id === arrParam?.varRef?.paramId
      );
      const mockData =
        outParam?.mockData || arrParam?.value
          ? head(text.mergeChildrenToOne(text.toJsonArr(arrParam?.value)))
          : {};
      const keys = keysIn(mockData);
      return keys.map((key) => {
        return {
          id: arrParam?.id,
          name: arrParam?.name + "[x]." + key,
          dataType: arrParam?.dataType,
        };
      });
    }
    return [
      {
        id: arrParam?.id,
        name: arrParam?.name + "[x]",
        dataType: arrParam?.dataType,
      },
    ];
  }, [node.inParams, preNodes]);

  return (
    <BasicConditions
      title={i18n.text("block.flow.node.listVar.filter.title")}
      hint={i18n.text("block.flow.node.listVar.filter.hint")}
      conditions={node.conditions || []}
      conditionsLogicOperation={node.conditionsLogicOperation || "and"}
      vars={vars}
      defaultExpand={true}
      onUpdateCondition={handleUpdateCondition}
      onDeleteCondition={handleDeleteCondition}
      onUpdateLogicOperation={handleUpdateLogicOperation}
      onAdd={handleAddCondition}
      onUpdateConditions={handleUpdateConditions}
    />
  );
};

export default FilterConditions;

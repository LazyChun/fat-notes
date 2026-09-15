import React from "react";
import styles from "./IfNodeEdit.less";
import { VarsInputs, BlockLine, FlowCollapse } from "../base";
import { useFlowNode, useI18n } from "hooks";
import { IfCondition, ElseCondition } from "./components";
import { Icon } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

// IF节点配置
const IfNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, onUpdateNode, vars, node } =
    useFlowNode<LogicFlow.IfNode>();
  // 强制转换
  const tNode = node as LogicFlow.IfNode;
  // 拖拽传感器配置
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // 拖拽结束处理
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const conditions = tNode.conditions || [];
      const oldIndex = conditions.findIndex((c) => c.id === active.id);
      const newIndex = conditions.findIndex((c) => c.id === over.id);
      const newConditions = arrayMove(conditions, oldIndex, newIndex);
      onUpdateNode({ ...tNode, conditions: newConditions });
    }
  };

  // 新增条件分支
  const handleAddCondition = () => {
    const newCondition: LogicFlow.IfCondition = {
      id: basic.uuid(),
      logicOperation: "and",
      items: [
        {
          id: basic.uuid(),
          operation: "equal",
        },
      ],
    };
    const conditions = tNode.conditions || [];
    const newDot: LogicFlow.Dot = {
      id: basic.uuid(),
      position: "right",
      refId: newCondition.id,
      refType: "ifCondition",
    };
    const dots = (tNode.dots || []).concat(newDot);
    onUpdateNode({ ...tNode, conditions: [...conditions, newCondition], dots });
  };

  // 更新条件
  const handleUpdateCondition = (condition: LogicFlow.IfCondition) => {
    const conditions = (tNode.conditions || []).map((c) =>
      c.id === condition.id ? condition : c,
    );
    onUpdateNode({ ...tNode, conditions });
  };

  // 删除条件
  const handleDeleteCondition = (conditionId: string) => {
    const conditions = (tNode.conditions || []).filter(
      (c) => c.id !== conditionId,
    );
    const dots = (tNode.dots || []).filter((d) => d.refId !== conditionId);
    onUpdateNode({ ...tNode, conditions, dots });
  };

  const conditions = tNode.conditions || [];

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={
          <div className={styles.conditionTitle}>
            {i18n.text("block.flow.node.config.if.title")}
          </div>
        }
        suffix={
          <Icon
            size={20}
            button
            type={IconType.ADD}
            onClick={handleAddCondition}
          />
        }
      >
        <div className={styles.conditionList}>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={conditions.map((c) => c.id)}
              strategy={verticalListSortingStrategy}
            >
              {conditions.map((condition, index) => (
                <IfCondition
                  key={condition.id}
                  vars={vars}
                  preNodes={preNodes}
                  condition={condition}
                  index={index}
                  isFirst={index === 0}
                  conditionCount={conditions.length}
                  onUpdate={handleUpdateCondition}
                  onDelete={handleDeleteCondition}
                />
              ))}
            </SortableContext>
          </DndContext>
          <ElseCondition />
        </div>
      </FlowCollapse>
    </div>
  );
};

export default IfNodeEdit;

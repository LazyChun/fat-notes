import React, { useMemo } from "react";
import styles from "./DsConditions.less";
import { useFlowNode, useI18n, useDbs } from "hooks";
import { FlowCollapse } from "../";
import { Select, Space, Empty } from "antd";
import { When } from "react-if";
import { DsCondition } from "./components";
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
import { If, Then, Else } from "react-if";
import { isEmpty } from "lodash";

interface DsConditionsProps {
  title: string;
  node: LogicFlow.DsBasicNode;
}

const DsConditions = (props: DsConditionsProps) => {
  const { title, node } = props;
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const { onUpdateNode } = useFlowNode<LogicFlow.DsBasicNode>();
  const { conditionsLogicOperation, conditions = [] } = node;
  const [dsCols] = useMemo(() => {
    const dsItem = dsItems.find((item) => item.id === node.dsId);
    const dsTable = dsItem?.tables?.find((t) => t.id === node.dsTableId);
    const dsCols = dsTable?.columns || [];
    return [dsCols];
  }, [node, dsItems]);
  // 从当前节点的inParams获取变量列表
  const vars = useMemo(() => {
    const varItems: LogicFlow.VarItem[] = [];
    (node.inParams || []).forEach((param) => {
      varItems.push({
        id: param.id,
        name: param.name || param.id,
        dataType: param.dataType,
      });
    });
    return varItems;
  }, [node.inParams]);

  // 拖拽传感器配置
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 拖拽结束处理
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = conditions.findIndex((c) => c.id === active.id);
      const newIndex = conditions.findIndex((c) => c.id === over.id);
      const newConditions = arrayMove(conditions, oldIndex, newIndex);
      onUpdateNode({ ...node, conditions: newConditions });
    }
  };

  // 新增条件分支
  const handleAddCondition = () => {
    const newCondition: LogicFlow.DsCondition = {
      id: basic.uuid(),
      name: i18n.text("block.flow.node.ds.conditions.name", {
        index: String(conditions.length + 1),
      }),
      logicOperation: "and",
      items: [
        {
          id: basic.uuid(),
          operation: "equal",
        },
      ],
    };
    onUpdateNode({ ...node, conditions: [...conditions, newCondition] });
  };

  // 更新条件
  const handleUpdateCondition = (condition: LogicFlow.DsCondition) => {
    const newConditions = conditions.map((c) =>
      c.id === condition.id ? condition : c
    );
    onUpdateNode({ ...node, conditions: newConditions });
  };

  // 删除条件
  const handleDeleteCondition = (conditionId: string) => {
    const newConditions = conditions.filter((c) => c.id !== conditionId);
    onUpdateNode({ ...node, conditions: newConditions });
  };

  // 更新条件逻辑操作符
  const handleUpdateLogicOperation = (value: string) => {
    onUpdateNode({ ...node, conditionsLogicOperation: value });
  };

  return (
    <FlowCollapse
      title={title}
      suffix={
        <Icon
          size={20}
          button
          type={IconType.ADD}
          onClick={handleAddCondition}
        />
      }
    >
      <div className={styles.container}>
        <If condition={!isEmpty(conditions)}>
          <Then>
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
                    <DsCondition
                      key={condition.id}
                      vars={vars}
                      condition={condition}
                      index={index}
                      dsCols={dsCols}
                      conditionCount={conditions.length}
                      onUpdate={handleUpdateCondition}
                      onDelete={handleDeleteCondition}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          </Then>
          <Else>
            <Empty
              description={i18n.text("block.flow.node.ds.conditions.empty")}
            />
          </Else>
        </If>
        <When condition={conditions.length > 1}>
          <Space>
            <div>
              {i18n.text("block.flow.node.ds.conditions.logicOperator")}
            </div>
            <Select
              size={"small"}
              value={conditionsLogicOperation}
              onChange={handleUpdateLogicOperation}
            >
              <Select.Option value={"and"}>
                {i18n.text("block.flow.node.config.if.logicOperation.and")}
              </Select.Option>
              <Select.Option value={"or"}>
                {i18n.text("block.flow.node.config.if.logicOperation.or")}
              </Select.Option>
            </Select>
          </Space>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default DsConditions;

import React, { ReactNode } from "react";
import styles from "./BasicConditions.less";
import { useI18n } from "hooks";
import { FlowCollapse } from "../";
import { Select, Space, Empty } from "antd";
import { When, If, Else, Then } from "react-if";
import { BasicCondition } from "./components";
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
import { isEmpty } from "lodash";

interface BasicConditionsProps {
  title: string;
  // 提示
  hint?: string;
  conditions: LogicFlow.DsCondition[];
  conditionsLogicOperation: string;
  vars: LogicFlow.VarItem[];
  defaultExpand?: boolean;
  onUpdateCondition: (condition: LogicFlow.DsCondition) => void;
  onDeleteCondition: (id: string) => void;
  onUpdateLogicOperation: (value: string) => void;
  onAdd: (newCondition: LogicFlow.DsCondition) => void;
  onUpdateConditions: (newConditions: LogicFlow.DsCondition[]) => void;
  // 自定义渲染条件值
  renderConditionValue?: (
    conditionValue: string,
    onChange: (value: string) => void
  ) => ReactNode;
}

const BasicConditions = (props: BasicConditionsProps) => {
  const {
    title,
    conditions,
    conditionsLogicOperation,
    vars,
    hint,
    defaultExpand = false,
    onUpdateCondition,
    onDeleteCondition,
    onUpdateLogicOperation,
    onUpdateConditions,
    onAdd,
    renderConditionValue,
  } = props;
  const i18n = useI18n();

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
      onUpdateConditions(newConditions);
    }
  };

  // 新增条件分支
  const handleAddCondition = () => {
    const newCondition: LogicFlow.DsCondition = {
      id: basic.uuid(),
      name: i18n
        .text("block.flow.node.ds.conditions.name")
        .replace("{index}", String(conditions.length + 1)),
      logicOperation: "and",
      items: [
        {
          id: basic.uuid(),
          operation: "equal",
        },
      ],
    };
    onAdd?.(newCondition);
  };

  return (
    <FlowCollapse
      title={title}
      hint={hint}
      defaultExpand={defaultExpand}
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
                    <BasicCondition
                      key={condition.id}
                      vars={vars}
                      condition={condition}
                      index={index}
                      conditionCount={conditions.length}
                      onUpdate={onUpdateCondition}
                      onDelete={onDeleteCondition}
                      renderConditionValue={renderConditionValue}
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
              onChange={onUpdateLogicOperation}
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

export default BasicConditions;

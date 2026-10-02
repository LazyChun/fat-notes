import React from "react";
import { Button, Input, Space, Tooltip } from "antd";
import {
  DeleteOutlined,
  CopyOutlined,
  PlusOutlined,
  HolderOutlined,
} from "@ant-design/icons";
import { FatForm, VarInput } from "components";
import { useI18n } from "hooks";
import styles from "./ConditionsEditor.less";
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
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface ConditionsEditorProps {
  conditions: LogicFlow.QuestionClassificationCondition[];
  vars: Array<{ id: string; name: string }>;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<LogicFlow.QuestionClassificationCondition>,
  ) => void;
  onDuplicate: (id: string) => void;
  onReorder: (conditions: LogicFlow.QuestionClassificationCondition[]) => void;
}

interface SortableConditionItemProps {
  condition: LogicFlow.QuestionClassificationCondition;
  index: number;
  vars: Array<{ id: string; name: string }>;
  namePlaceholder: (index: number) => string;
  textPlaceholder: string;
  copyText: string;
  deleteText: string;
  onRemove: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<LogicFlow.QuestionClassificationCondition>,
  ) => void;
  onDuplicate: (id: string) => void;
}

const SortableConditionItem = (props: SortableConditionItemProps) => {
  const {
    condition,
    index,
    vars,
    namePlaceholder,
    textPlaceholder,
    copyText,
    deleteText,
    onRemove,
    onUpdate,
    onDuplicate,
  } = props;

  const textLen = (condition.conditionText || "").length;

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: condition.id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 999 : "auto",
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.conditionItem}>
      <div className={styles.conditionHeader}>
        <span
          ref={setActivatorNodeRef}
          className={styles.dragHandle}
          {...attributes}
          {...listeners}
        >
          <HolderOutlined />
        </span>
        <Input
          size="small"
          value={condition.name}
          onChange={(e) => onUpdate(condition.id, { name: e.target.value })}
          placeholder={namePlaceholder(index + 1)}
          className={styles.conditionName}
          variant="borderless"
        />
        <Space size={4}>
          <span style={{ color: "#999", fontSize: 12 }}>{textLen}</span>
          <Tooltip title={copyText}>
            <Button
              size="small"
              type="text"
              icon={<CopyOutlined />}
              onClick={() => onDuplicate(condition.id)}
            />
          </Tooltip>
          <Tooltip title={deleteText}>
            <Button
              size="small"
              type="text"
              icon={<DeleteOutlined />}
              onClick={() => onRemove(condition.id)}
            />
          </Tooltip>
        </Space>
      </div>
      <div className={styles.conditionContent}>
        <VarInput
          vars={vars}
          value={condition.conditionText || ""}
          onChange={(val) => onUpdate(condition.id, { conditionText: val })}
          placeholder={textPlaceholder}
          height={60}
        />
      </div>
    </div>
  );
};

const ConditionsEditor = (props: ConditionsEditorProps) => {
  const {
    conditions,
    vars,
    onAdd,
    onRemove,
    onUpdate,
    onDuplicate,
    onReorder,
  } = props;
  const i18n = useI18n();
  const label = i18n.text(
    "block.flow.node.config.questionClassification.conditions",
  );
  const addLabel = i18n.text(
    "block.flow.node.config.questionClassification.conditions.add",
  );
  const namePlaceholder = (index: number) =>
    i18n.text(
      "block.flow.node.config.questionClassification.condition.name.placeholder",
      {
        index: `${index}`,
      },
    );
  const textPlaceholder = i18n.text(
    "block.flow.node.config.questionClassification.condition.text.placeholder",
  );
  const copyText = i18n.text("common.copy");
  const deleteText = i18n.text("common.delete");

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

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;

    const oldIndex = conditions.findIndex((c) => c.id === active.id);
    const newIndex = conditions.findIndex((c) => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(arrayMove(conditions, oldIndex, newIndex));
  };

  return (
    <FatForm.Item label={label} required>
      <div className={styles.conditions}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={conditions.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            {conditions.map((condition, index) => {
              return (
                <SortableConditionItem
                  key={condition.id}
                  condition={condition}
                  index={index}
                  vars={vars}
                  namePlaceholder={namePlaceholder}
                  textPlaceholder={textPlaceholder}
                  copyText={copyText}
                  deleteText={deleteText}
                  onRemove={onRemove}
                  onUpdate={onUpdate}
                  onDuplicate={onDuplicate}
                />
              );
            })}
          </SortableContext>
        </DndContext>
        <Button block type="dashed" icon={<PlusOutlined />} onClick={onAdd}>
          {addLabel}
        </Button>
      </div>
    </FatForm.Item>
  );
};

export default ConditionsEditor;

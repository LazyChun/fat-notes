/**
 * 可拖拽排序、可勾选隐藏的列表
 *
 * @author By AICode
 * @date 2026-10-11
 */
import React from "react";
import { Checkbox, Empty } from "antd";
import { HolderOutlined } from "@ant-design/icons";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import styles from "./SortableCheckList.less";

// 拖拽启动距离，避免点击勾选时误触发排序 - By AICode
const DRAG_ACTIVATION_DISTANCE = 6;

export interface SortableCheckItem {
  id: string;
  title: string;
  hint?: string;
  hidden: boolean;
}

interface SortableCheckListProps {
  items: SortableCheckItem[];
  emptyText?: string;
  onReorder: (ids: string[]) => void;
  onHiddenChange: (id: string, hidden: boolean) => void;
}

interface SortableCheckRowProps {
  item: SortableCheckItem;
  hideLabel: string;
  onHiddenChange: (id: string, hidden: boolean) => void;
}

// 单行：拖拽把手、名称、隐藏勾选 - By AICode
const SortableCheckRow: React.FC<SortableCheckRowProps> = (props) => {
  const { item, hideLabel, onHiddenChange } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  const rowStyle: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 1 : "auto",
  };

  return (
    <div ref={setNodeRef} className={styles.row} style={rowStyle}>
      <span className={styles.drag} {...attributes} {...listeners}>
        <HolderOutlined />
      </span>
      <span className={styles.title} title={item.title}>
        {item.title}
      </span>
      {item.hint ? <span className={styles.hint}>{item.hint}</span> : null}
      <Checkbox
        checked={item.hidden}
        onChange={(event) => onHiddenChange(item.id, event.target.checked)}
      >
        {hideLabel}
      </Checkbox>
    </div>
  );
};

// 一组可排序的隐藏勾选行 - By AICode
const SortableCheckList: React.FC<SortableCheckListProps> = (props) => {
  const { items, emptyText, onReorder, onHiddenChange } = props;
  const i18n = useI18n();
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE },
    }),
  );

  // 拖拽结束后把新顺序交给外部 - By AICode
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.id === String(active.id));
    const newIndex = items.findIndex((item) => item.id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(items, oldIndex, newIndex).map((item) => item.id));
  };

  if (items.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={emptyText || i18n.text("common.data.empty")}
      />
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={styles.list}>
          {items.map((item) => (
            <SortableCheckRow
              key={item.id}
              item={item}
              hideLabel={i18n.text("components.addBar.hide")}
              onHiddenChange={onHiddenChange}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
};

export default SortableCheckList;

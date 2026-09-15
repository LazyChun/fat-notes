import React from "react";
import styles from "./McpServerArgsList.less";
import { useMemo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { basic } from "utils";
import McpServerArgRow, {
  type McpServerArgItem,
} from "../McpServerArgRow/McpServerArgRow";

interface McpServerArgsListProps {
  items: McpServerArgItem[];
  onChange: (nextItems: McpServerArgItem[]) => void;
}

const McpServerArgsList: React.FC<McpServerArgsListProps> = (props) => {
  const { items, onChange } = props;
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const ids = useMemo(() => items.map((item) => item.id), [items]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    if (active.id === over.id) return;
    const oldIndex = items.findIndex((it) => it.id === active.id);
    const newIndex = items.findIndex((it) => it.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onChange(arrayMove(items, oldIndex, newIndex));
  };

  const handleValueChange = (index: number, value: string) => {
    const nextItems = items.slice();
    nextItems[index] = { ...nextItems[index], value };
    onChange(nextItems);
  };

  const handleAdd = (index: number) => {
    const nextItems = items.slice();
    nextItems.splice(index + 1, 0, { id: basic.uuid(), value: "" });
    onChange(nextItems);
  };

  const handleDelete = (index: number) => {
    if (items.length <= 1) {
      onChange([{ ...items[0], value: "" }]);
      return;
    }
    const nextItems = items.slice();
    nextItems.splice(index, 1);
    onChange(nextItems);
  };

  return (
    <div className={styles.container}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {items.map((item, index) => (
            <McpServerArgRow
              key={item.id}
              item={item}
              disableDelete={items.length <= 1}
              onValueChange={(value) => handleValueChange(index, value)}
              onAdd={() => handleAdd(index)}
              onDelete={() => handleDelete(index)}
            />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
};

export default McpServerArgsList;

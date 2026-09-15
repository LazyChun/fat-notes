import React from "react";
import styles from "./QueriesSelector.less";
import { Query } from "components";
import { AddQuery, AddExpression } from "./components";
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
import { QueryProps } from "../Query/Query";

// 创建可排序的Query组件包装器
const SortableQuery = ({ query, item, onUpdateConfig }: QueryProps) => {
  const { setNodeRef, transform, isDragging } = useSortable({
    id: query.id,
  });

  const style = {
    transform: transform ? `translate3d(0px, ${transform.y}px, 0)` : undefined,
    // 添加拖拽时的样式
    zIndex: isDragging ? 999 : "auto",
  };

  return (
    <div ref={setNodeRef} style={style}>
      <Query
        key={query.id}
        item={item}
        onUpdateConfig={onUpdateConfig}
        query={query}
      />
    </div>
  );
};

interface QueriesSelectorProps {
  onUpdateConfig: (item: Block.Item) => void;
  item: Block.Item;
}

const QueriesSelector = (props: QueriesSelectorProps) => {
  const { onUpdateConfig, item } = props;
  const queries = item.reqParams?.queries || [];
  const sensors = useSensors(
    useSensor(PointerSensor, {}),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = queries.findIndex((q) => q.id === active.id);
      const newIndex = queries.findIndex((q) => q.id === over.id);
      const newQueries = arrayMove(queries, oldIndex, newIndex);
      // 更新配置
      onUpdateConfig({
        ...item,
        reqParams: {
          ...item.reqParams,
          queries: newQueries,
        },
      });
    }
  };
  return (
    <div className={styles.container}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={queries.map((q) => q.id)}
          strategy={verticalListSortingStrategy}
        >
          {queries.map((query) => (
            <SortableQuery
              key={query.id}
              query={query}
              item={item}
              onUpdateConfig={onUpdateConfig}
            />
          ))}
        </SortableContext>
      </DndContext>
      <div className={styles.addButtons}>
        <AddQuery item={item} onUpdateConfig={onUpdateConfig} />
        <AddExpression item={item} onUpdateConfig={onUpdateConfig} />
      </div>
    </div>
  );
};

export default QueriesSelector;

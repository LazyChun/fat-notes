import React, { useContext } from "react";
import styles from "./FuncItems.less";
import classNames from "classnames";
import { FuncDetail } from "../";
import { QueryContext } from "../../../query";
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
  rectSortingStrategy,
} from "@dnd-kit/sortable";

const FuncItems = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const funcs = query?.dataConfig?.funcs || [];
  // 设置传感器
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  // 处理拖拽结束事件
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = funcs.findIndex((item) => item.id === active.id);
      const newIndex = funcs.findIndex((item) => item.id === over.id);

      const newFuncs = arrayMove(funcs, oldIndex, newIndex);
      handleUpdateFuncs(newFuncs);
    }
  };
  // 设置funcs
  const handleUpdateFuncs = (newFuncs: Block.DataFunction[]) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query?.dataConfig,
        funcs: newFuncs,
      },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={funcs.map((item) => item.id)}
          strategy={rectSortingStrategy}
        >
          {funcs.map((item) => (
            <FuncDetail key={item.id} funcItem={item} />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
};

export default FuncItems;

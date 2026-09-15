import React, { useMemo } from "react";
import styles from "./DsQuerySorts.less";
import { DsQuerySort, AddSortBtn } from "./components";
import { FlowCollapse } from "../../../base";
import { useI18n, useDbs, useFlowNode } from "hooks";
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
import { basic } from "utils";
import { Empty } from "antd";
import { Else, If, Then } from "react-if";
import { isEmpty } from "lodash";

interface DsQuerySortsProps {
  node: LogicFlow.DsQueryNode;
}

const DsQuerySorts = (props: DsQuerySortsProps) => {
  const { node } = props;
  const sorts = node.sorts || [];
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const { onUpdateNode } = useFlowNode<LogicFlow.DsQueryNode>();

  const [dsCols] = useMemo(() => {
    const dsItem = dsItems.find((item) => item.id === node.dsId);
    const dsTable = dsItem?.tables?.find((t) => t.id === node.dsTableId);
    const dsCols = dsTable?.columns || [];
    return [dsCols];
  }, [node.dsId, node.dsTableId, dsItems]);

  // Filter available columns (not already in sorts)
  const availableCols = useMemo(() => {
    const usedColIds = sorts.map((s) => s.dsColId);
    return dsCols.filter((col) => !usedColIds.includes(col.id));
  }, [dsCols, sorts]);

  // Drag sensors configuration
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

  // Handle drag end
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = sorts.findIndex((s) => s.id === active.id);
      const newIndex = sorts.findIndex((s) => s.id === over.id);
      const newSorts = arrayMove(sorts, oldIndex, newIndex);
      onUpdateNode({ ...node, sorts: newSorts });
    }
  };

  // Add sort
  const handleAddSort = (dsColId: string) => {
    const newSort: LogicFlow.DsColSort = {
      id: basic.uuid(),
      dsColId,
      sort: "asc",
    };
    onUpdateNode({ ...node, sorts: [...sorts, newSort] });
  };

  // Update sort
  const handleUpdateSort = (sortId: string, sortOrder: string) => {
    const newSorts = sorts.map((s) =>
      s.id === sortId ? { ...s, sort: sortOrder } : s
    );
    onUpdateNode({ ...node, sorts: newSorts });
  };

  // Delete sort
  const handleDeleteSort = (sortId: string) => {
    const newSorts = sorts.filter((s) => s.id !== sortId);
    onUpdateNode({ ...node, sorts: newSorts });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.dsQuery.sort")}
      defaultExpand={false}
      suffix={
        availableCols.length > 0 ? (
          <AddSortBtn dsCols={availableCols} onAddSort={handleAddSort} />
        ) : null
      }
    >
      <div className={styles.container}>
        <If condition={!isEmpty(sorts)}>
          <Then>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={sorts.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                {sorts.map((sort) => (
                  <DsQuerySort
                    key={sort.id}
                    dsColSort={sort}
                    dsCols={dsCols}
                    onDelete={handleDeleteSort}
                    onUpdateSort={(sortOrder) =>
                      handleUpdateSort(sort.id, sortOrder)
                    }
                  />
                ))}
              </SortableContext>
            </DndContext>
          </Then>
          <Else>
            <Empty
              description={i18n.text("block.flow.node.dsQuery.sort.empty")}
            />
          </Else>
        </If>
      </div>
    </FlowCollapse>
  );
};

export default DsQuerySorts;

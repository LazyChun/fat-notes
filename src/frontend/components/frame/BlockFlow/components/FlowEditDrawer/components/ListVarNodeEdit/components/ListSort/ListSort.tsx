import React from "react";
import { useFlowNode } from "hooks";
import { useI18n } from "hooks";
import { Switch, Select, Button, Input, Space } from "antd";
import { FlowCollapse } from "../../../base";
import { PlusOutlined } from "@ant-design/icons";
import { basic } from "utils";
import { Icon } from "components";
import { IconType } from "enums";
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
import SortableSortField from "./components/SortableSortField";

const ListSort = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ListVarNode>();

  const handleSortableChange = (checked: boolean) => {
    onUpdateNode({
      ...node,
      sortable: checked,
      sort: checked ? node.sort || [] : [],
    });
  };

  const handleAddSortField = () => {
    const newSortField: LogicFlow.VarFieldSort = {
      id: basic.uuid(),
      field: "",
      sort: "asc",
    };
    onUpdateNode({
      ...node,
      sort: [...(node.sort || []), newSortField],
    });
  };

  const handleUpdateSortField = (
    index: number,
    field: string,
    sort: string
  ) => {
    const updatedSort = [...(node.sort || [])];
    updatedSort[index] = {
      ...updatedSort[index],
      field,
      sort,
    };
    onUpdateNode({
      ...node,
      sort: updatedSort,
    });
  };

  const handleDeleteSortField = (index: number) => {
    const updatedSort = [...(node.sort || [])];
    updatedSort.splice(index, 1);
    onUpdateNode({
      ...node,
      sort: updatedSort,
    });
  };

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
      const oldIndex = node.sort?.findIndex((c) => c.id === active.id) ?? -1;
      const newIndex = node.sort?.findIndex((c) => c.id === over.id) ?? -1;
      
      if (oldIndex !== -1 && newIndex !== -1) {
        const newSort = arrayMove(node.sort || [], oldIndex, newIndex);
        onUpdateNode({ ...node, sort: newSort });
      }
    }
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.listVar.sort.title")}
      defaultExpand={node.sortable}
      suffix={
        <Switch
          size="small"
          checked={node.sortable}
          onChange={handleSortableChange}
        />
      }
    >
      {node.sortable && (
        <div style={{ marginTop: "4px" }}>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={(node.sort || []).map(c => c.id)}
              strategy={verticalListSortingStrategy}
            >
              {(node.sort || []).map((sortItem, index) => (
                <SortableSortField
                  key={sortItem.id}
                  sortItem={sortItem}
                  index={index}
                  onUpdateSortField={handleUpdateSortField}
                  onDeleteSortField={handleDeleteSortField}
                />
              ))}
            </SortableContext>
          </DndContext>

          <Button
            type="dashed"
            block
            size={"small"}
            icon={<PlusOutlined />}
            onClick={handleAddSortField}
          >
            {i18n.text("block.flow.node.listVar.sort.addField")}
          </Button>
        </div>
      )}
    </FlowCollapse>
  );
};

export default ListSort;

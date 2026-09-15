import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Space, Input, Select } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import {HolderOutlined} from "@ant-design/icons"

interface SortableSortFieldProps {
  sortItem: LogicFlow.VarFieldSort;
  index: number;
  onUpdateSortField: (index: number, field: string, sort: string) => void;
  onDeleteSortField: (index: number) => void;
}

const SortableSortField: React.FC<SortableSortFieldProps> = ({
  sortItem,
  index,
  onUpdateSortField,
  onDeleteSortField,
}) => {
  const i18n = useI18n();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sortItem.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: 'grab',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    marginBottom: '8px',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="sortable-sort-field"
    >
      <div
        {...attributes}
        {...listeners}
        style={{
          cursor: 'grab',
          padding: '0 4px',
          marginRight: '4px',
        }}
      >
        <HolderOutlined/>
      </div>
      <Space.Compact style={{ flex: 1 }}>
        <Input
          value={sortItem.field}
          onChange={(e) =>
            onUpdateSortField(index, e.target.value, sortItem.sort)
          }
          size={"small"}
          placeholder={i18n.text(
            "block.flow.node.listVar.sort.field.placeholder"
          )}
        />
        <Select
          value={sortItem.sort}
          onChange={(value) =>
            onUpdateSortField(index, sortItem.field, value)
          }
          size={"small"}
          style={{ width: "120px" }}
          options={[
            {
              label: i18n.text("block.flow.node.listVar.sort.asc"),
              value: "asc",
            },
            {
              label: i18n.text("block.flow.node.listVar.sort.desc"),
              value: "desc",
            },
          ]}
        />
      </Space.Compact>
      <Icon
        size={16}
        button
        type={IconType.REMOVE}
        onClick={() => onDeleteSortField(index)}
      />
    </div>
  );
};

export default SortableSortField;
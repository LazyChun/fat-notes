import React from "react";
import styles from "./McpServerArgRow.less";
import { Input, Space } from "antd";
import { HolderOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "components";
import { IconType } from "enums";

export interface McpServerArgItem {
  id: string;
  value: string;
}

interface McpServerArgRowProps {
  item: McpServerArgItem;
  disableDelete: boolean;
  onValueChange: (value: string) => void;
  onAdd: () => void;
  onDelete: () => void;
}

const McpServerArgRow: React.FC<McpServerArgRowProps> = (props) => {
  const { item, disableDelete, onValueChange, onAdd, onDelete } = props;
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
    zIndex: isDragging ? 999 : "auto",
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div ref={setNodeRef} className={styles.container} style={rowStyle}>
      <span className={styles.dragHandle} {...attributes} {...listeners}>
        <HolderOutlined />
      </span>
      <Input
        className={styles.input}
        value={item.value}
        onChange={(e) => onValueChange(e.target.value)}
      />
      <Space>
        <Icon type={IconType.ADD} button onClick={onAdd} size={16} />
        <Icon
          disabled={disableDelete}
          type={IconType.REMOVE}
          button
          onClick={onDelete}
          size={16}
        />
      </Space>
    </div>
  );
};

export default McpServerArgRow;

import React, { useMemo } from "react";
import styles from "./DsQuerySort.less";
import { Select, Space } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { HolderOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface DsQuerySortProps {
  dsColSort: LogicFlow.DsColSort;
  dsCols: Db.DbsColumn[];
  onDelete: (id: string) => void;
  onUpdateSort: (sort: string) => void;
}

const DsQuerySort = (props: DsQuerySortProps) => {
  const { dsColSort, dsCols, onDelete, onUpdateSort } = props;

  // Sortable hook for drag-and-drop
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: dsColSort.id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 999 : "auto",
    opacity: isDragging ? 0.8 : 1,
  };

  const name = useMemo(() => {
    const dsCol = dsCols?.find((c) => c.id === dsColSort.dsColId);
    return dsCol?.name || "--";
  }, [dsCols, dsColSort.dsColId]);

  return (
    <div ref={setNodeRef} style={style} className={styles.container}>
      <div className={styles.left}>
        <HolderOutlined
          className={styles.dragIcon}
          {...attributes}
          {...listeners}
        />
        <div className={styles.name}>{name}</div>
      </div>
      <Space>
        <Select
          size="small"
          style={{ width: 80 }}
          onSelect={(v) => onUpdateSort(v)}
          value={dsColSort.sort}
        >
          <Select.Option value={"asc"}>ASC</Select.Option>
          <Select.Option value={"desc"}>DESC</Select.Option>
        </Select>
        <Icon
          type={IconType.REMOVE}
          button
          size={16}
          onClick={() => onDelete(dsColSort.id)}
        />
      </Space>
    </div>
  );
};

export default DsQuerySort;

import React from "react";
import { HolderOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "components";
import { IconType } from "enums";
import styles from "./CarouselFileRow.less";

interface CarouselFileRowProps {
  id: string;
  name: string;
  missing?: boolean;
  onRemove: (id: string) => void;
}

// 轮播文件的一行，拖拽手柄调整播放顺序
const CarouselFileRow = (props: CarouselFileRowProps) => {
  const { id, name, missing, onRemove } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 2 : "auto",
    opacity: isDragging ? 0.85 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.row}>
      <span className={styles.handle} {...attributes} {...listeners}>
        <HolderOutlined />
      </span>
      <span className={missing ? styles.missing : styles.name} title={name}>
        {name}
      </span>
      <span className={styles.remove} onClick={() => onRemove(id)}>
        <Icon size={14} type={IconType.CLOSE} />
      </span>
    </div>
  );
};

export default CarouselFileRow;

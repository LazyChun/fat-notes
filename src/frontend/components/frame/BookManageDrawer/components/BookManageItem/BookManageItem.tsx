import React from "react";
import {
  DeleteOutlined,
  EditOutlined,
  HolderOutlined,
} from "@ant-design/icons";
import { Popconfirm, Tag, Tooltip, Typography } from "antd";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { IconButton, Tip } from "components";
import { useI18n } from "hooks";
import styles from "../../BookManageDrawer.less";

interface BookManageItemProps {
  name: string;
  isCurrent: boolean;
  disabled?: boolean;
  canDelete: boolean;
  onRename: (name: string) => void;
  onDelete: (name: string) => void;
}

const BookManageItem = (props: BookManageItemProps) => {
  const { name, isCurrent, disabled, canDelete, onRename, onDelete } = props;
  const i18n = useI18n();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: name, disabled });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={`${styles.item} ${isDragging ? styles.dragging : ""}`}
    >
      <div className={styles.main}>
        <Typography.Text
          className={styles.name}
          strong
          ellipsis={{ tooltip: name }}
        >
          {name}
        </Typography.Text>
        {isCurrent ? (
          <Tag color="blue">{i18n.text("common.book.tag.current")}</Tag>
        ) : null}
      </div>
      <div className={styles.actions}>
        <Tip type="tooltip" text={i18n.text("common.edit")}>
          <IconButton
            type="icon"
            size={24}
            onClick={() => {
              if (!disabled) {
                onRename(name);
              }
            }}
          >
            <EditOutlined />
          </IconButton>
        </Tip>
        <Popconfirm
          title={i18n.text("common.book.delete.confirm")}
          description={
            isCurrent
              ? i18n.text("common.book.delete.confirm.current")
              : undefined
          }
          okText={i18n.text("common.ok")}
          cancelText={i18n.text("common.cancel")}
          disabled={disabled || !canDelete}
          onConfirm={() => onDelete(name)}
        >
          <span>
            <Tip type="tooltip" text={i18n.text("common.delete")}>
              <IconButton type="icon" size={24} danger>
                <DeleteOutlined />
              </IconButton>
            </Tip>
          </span>
        </Popconfirm>
        <Tooltip title={i18n.text("common.book.action.drag")}>
          <span
            ref={setActivatorNodeRef}
            className={styles.dragHandle}
            {...attributes}
            {...listeners}
          >
            <HolderOutlined />
          </span>
        </Tooltip>
      </div>
    </div>
  );
};

export default BookManageItem;

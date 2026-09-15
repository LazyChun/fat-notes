import React from "react";
import styles from "./MemoryItem.less";
import {
  Collapse,
  Descriptions,
  Popconfirm,
  Space,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  DeleteOutlined,
  EditOutlined,
  HolderOutlined,
} from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { IconButton, Tip } from "components";
import type { MemoryItem } from "reducers/settings/aiSlice";

interface MemoryItemProps {
  item: MemoryItem;
  onEdit: (item: MemoryItem) => void;
  onDelete: (id: string) => void;
}

const MemoryItemComp = (props: MemoryItemProps) => {
  const { item, onEdit, onDelete } = props;
  const i18n = useI18n();

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const meta = (() => {
    const storageType = item.storageType || "-";
    const memType = item.type || "-";
    return `${item.id} · ${memType} · ${storageType}`;
  })();

  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelMain}>
        <div className={styles.panelTitle}>
          <Typography.Text strong ellipsis={{ tooltip: item.name }}>
            {item.name}
          </Typography.Text>
          {item.type ? <Tag>{item.type}</Tag> : null}
          {item.storageType ? <Tag>{item.storageType}</Tag> : null}
        </div>
        <div className={styles.panelMeta}>
          <Typography.Text type="secondary" ellipsis={{ tooltip: meta }}>
            {meta}
          </Typography.Text>
        </div>
      </div>
    </div>
  );

  const extra = (
    <Space size={4} onClick={(e) => e.stopPropagation()}>
      <Tip type={"tooltip"} title={i18n.text("common.edit")}>
        <IconButton type={"icon"} size={24} onClick={() => onEdit(item)}>
          <EditOutlined />
        </IconButton>
      </Tip>
      <Popconfirm
        title={i18n.text("ai.settings.delete.confirm.title")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        onConfirm={() => onDelete(item.id)}
      >
        <Tip type={"tooltip"} title={i18n.text("common.delete")}>
          <IconButton type={"icon"} size={24} danger>
            <DeleteOutlined />
          </IconButton>
        </Tip>
      </Popconfirm>
      <Tooltip title={i18n.text("ai.settings.action.drag")}>
        <span
          ref={setActivatorNodeRef}
          className={styles.dragHandle}
          {...attributes}
          {...listeners}
          onPointerDown={(e) => {
            e.stopPropagation();
            listeners.onPointerDown?.(e);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            listeners.onKeyDown?.(e);
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <HolderOutlined />
        </span>
      </Tooltip>
    </Space>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.container} ${isDragging ? styles.dragging : ""}`}
    >
      <Collapse
        size="small"
        ghost={true}
        style={{ borderRadius: 8 }}
        collapsible="header"
        items={[
          {
            key: item.id,
            label: header,
            style: { borderRadius: 8 },
            extra: extra,
            children: (
              <Descriptions size="small" column={1}>
                <Descriptions.Item label={i18n.text("ai.settings.column.id")}>
                  <Typography.Text ellipsis={{ tooltip: item.id }}>
                    {item.id}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("ai.memory.field.type")}>
                  <Typography.Text>{item.type || "-"}</Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.memory.field.storageType")}
                >
                  <Typography.Text>{item.storageType || "-"}</Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.memory.field.storagePath")}
                >
                  {item.storagePath ? (
                    <Typography.Text ellipsis={{ tooltip: item.storagePath }}>
                      {item.storagePath}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                {item.type === "short" ? (
                  <Descriptions.Item
                    label={i18n.text("ai.memory.field.expiration")}
                  >
                    {typeof item.expiration === "number" ? (
                      <Typography.Text>
                        {item.expiration}
                        {item.expirationUnit ? ` ${item.expirationUnit}` : ""}
                      </Typography.Text>
                    ) : (
                      <Typography.Text type="secondary">-</Typography.Text>
                    )}
                  </Descriptions.Item>
                ) : null}
                <Descriptions.Item
                  label={i18n.text("ai.memory.field.description")}
                >
                  {item.description ? (
                    <Typography.Text ellipsis={{ tooltip: item.description }}>
                      {item.description}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
              </Descriptions>
            ),
          },
        ]}
      />
    </div>
  );
};

export default MemoryItemComp;

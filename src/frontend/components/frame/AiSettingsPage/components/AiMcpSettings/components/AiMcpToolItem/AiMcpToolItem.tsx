import React from "react";
import styles from "./AiMcpToolItem.less";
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
import type { McpToolItem } from "reducers/settings/aiSlice";

interface AiMcpToolItemProps {
  item: McpToolItem;
  onEdit: (item: McpToolItem) => void;
  onDelete: (id: string) => void;
}

const AiMcpToolItem = (props: AiMcpToolItemProps) => {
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

  const typeText = item.type || "-";
  const isSystem = item.isSystem === true || item.editable === false;
  const enabledText =
    item.enable === false
      ? i18n.text("common.bool.close")
      : i18n.text("common.bool.open");
  const meta = `${typeText} · ${enabledText}`;

  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelMain}>
        <div className={styles.panelTitle}>
          <Typography.Text strong ellipsis={{ tooltip: item.name }}>
            {item.name}
          </Typography.Text>
          <Tag>{typeText}</Tag>
          {isSystem ? (
            <Tag color="blue">{i18n.text("ai.mcp.tag.system")}</Tag>
          ) : null}
          {item.enable === false ? (
            <Tag>{i18n.text("common.bool.close")}</Tag>
          ) : (
            <Tag color="green">{i18n.text("common.bool.open")}</Tag>
          )}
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
      {!isSystem ? (
        <Tip type={"tooltip"} title={i18n.text("common.edit")}>
          <IconButton type={"icon"} size={24} onClick={() => onEdit(item)}>
            <EditOutlined />
          </IconButton>
        </Tip>
      ) : null}
      {!isSystem ? (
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
      ) : null}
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

  const confText = (() => {
    if (!item.conf || typeof item.conf !== "object") return "-";
    try {
      return JSON.stringify(item.conf);
    } catch {
      return String(item.conf);
    }
  })();

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.container} ${isDragging ? styles.dragging : ""}`}
    >
      <Collapse
        size="small"
        ghost={true}
        collapsible="header"
        style={{ borderRadius: 8 }}
        items={[
          {
            key: item.id,
            label: header,
            extra: extra,
            style: { borderRadius: 8 },
            children: (
              <Descriptions size="small" column={1}>
                <Descriptions.Item label={i18n.text("ai.settings.column.id")}>
                  <Typography.Text ellipsis={{ tooltip: item.id }}>
                    {item.id}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("common.type")}>
                  <Typography.Text ellipsis={{ tooltip: typeText }}>
                    {typeText}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("ai.mcp.field.enable")}>
                  <Typography.Text>{enabledText}</Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("ai.mcp.field.conf")}>
                  <Typography.Text ellipsis={{ tooltip: confText }}>
                    {confText}
                  </Typography.Text>
                </Descriptions.Item>
              </Descriptions>
            ),
          },
        ]}
      />
    </div>
  );
};

export default AiMcpToolItem;

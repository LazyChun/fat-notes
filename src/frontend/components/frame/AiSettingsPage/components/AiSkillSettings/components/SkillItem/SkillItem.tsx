import React from "react";
import styles from "./SkillItem.less";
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
  FileTextOutlined,
  FolderOpenOutlined,
  HolderOutlined,
} from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { IconButton, Tip } from "components";
import type { SkillItem } from "reducers/settings/aiSlice";

interface SkillItemProps {
  item: SkillItem;
  onEdit: (item: SkillItem) => void;
  onEditContent: (item: SkillItem, action: string) => void;
  onDelete: (id: string) => void;
}

const SkillItemComp = (props: SkillItemProps) => {
  const { item, onEdit, onEditContent, onDelete } = props;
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

  const enabledText = item.enable
    ? i18n.text("common.bool.open")
    : i18n.text("common.bool.close");

  const meta = (() => {
    const name = item.name || item.id;
    return `${name} · ${item.id} · ${enabledText}`;
  })();

  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelMain}>
        <div className={styles.panelTitle}>
          <Typography.Text strong ellipsis={{ tooltip: item.name || item.id }}>
            {item.name || item.id}
          </Typography.Text>
          <Tag>{enabledText}</Tag>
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
      <Tip type={"tooltip"} title={i18n.text("ai.skill.action.openFolder")}>
        <IconButton
          type={"icon"}
          size={24}
          onClick={() => onEditContent(item, "openFolder")}
        >
          <FolderOpenOutlined />
        </IconButton>
      </Tip>
      <Tip type={"tooltip"} title={i18n.text("ai.skill.action.editContent")}>
        <IconButton
          type={"icon"}
          size={24}
          onClick={() => onEditContent(item, "drawer")}
        >
          <FileTextOutlined />
        </IconButton>
      </Tip>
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

  const tagsText =
    item.tags && item.tags.length > 0 ? item.tags.join(", ") : "-";
  const langsText =
    item.langs && item.langs.length > 0 ? item.langs.join(", ") : "-";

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
                <Descriptions.Item label={i18n.text("ai.mcp.field.enable")}>
                  <Typography.Text>{enabledText}</Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.skill.field.skillPath")}
                >
                  {item.effectiveSkillPath || item.skillPath ? (
                    <Typography.Text
                      ellipsis={{
                        tooltip: item.effectiveSkillPath || item.skillPath,
                      }}
                    >
                      {item.effectiveSkillPath || item.skillPath}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.settings.column.langs")}
                >
                  <Typography.Text ellipsis={{ tooltip: langsText }}>
                    {langsText}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("ai.kb.form.tags")}>
                  <Typography.Text ellipsis={{ tooltip: tagsText }}>
                    {tagsText}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.mcp.field.description")}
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

export default SkillItemComp;

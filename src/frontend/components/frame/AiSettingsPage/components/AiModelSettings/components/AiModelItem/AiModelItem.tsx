import React from "react";
import styles from "./AiModelItem.less";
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
  CheckOutlined,
  CopyOutlined,
} from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { type ModelItem, setDefaultModel } from "reducers/settings/aiSlice";
import { IconButton, Tip } from "components";

interface AiModelItemProps {
  item: ModelItem;
  isDefault: boolean;
  onEdit: (item: ModelItem) => void;
  onDelete: (id: string) => void;
  onClone: (item: ModelItem) => void;
}

const AiModelItem = (props: AiModelItemProps) => {
  const { item, isDefault, onEdit, onDelete, onClone } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();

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
    const modelText = item.model || "-";
    return `${modelText}}`;
  })();

  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelMain}>
        <div className={styles.panelTitle}>
          <Typography.Text strong ellipsis={{ tooltip: item.name }}>
            {item.name}
          </Typography.Text>
          {isDefault ? (
            <Tag color="blue">{i18n.text("ai.settings.tag.default")}</Tag>
          ) : null}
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
      {!isDefault && (
        <Tip
          type={"tooltip"}
          title={i18n.text("ai.settings.action.setDefault")}
        >
          <IconButton
            type={"icon"}
            size={24}
            onClick={() => dispatch(setDefaultModel(item.id))}
          >
            <CheckOutlined />
          </IconButton>
        </Tip>
      )}
      {item.id !== "edge_prompt_phi4_mini" && (
        <Tip type={"tooltip"} title={i18n.text("common.edit")}>
          <IconButton type={"icon"} size={24} onClick={() => onEdit(item)}>
            <EditOutlined />
          </IconButton>
        </Tip>
      )}
      {item.id !== "edge_prompt_phi4_mini" && (
        <Tip type={"tooltip"} title={i18n.text("common.clone")}>
          <IconButton type={"icon"} size={24} onClick={() => onClone(item)}>
            <CopyOutlined />
          </IconButton>
        </Tip>
      )}
      {item.id !== "edge_prompt_phi4_mini" && (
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
      )}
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
                <Descriptions.Item label={i18n.text("ai.settings.column.url")}>
                  <Typography.Text ellipsis={{ tooltip: item.url }}>
                    {item.url}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.settings.column.model")}
                >
                  {item.model ? (
                    <Typography.Text ellipsis={{ tooltip: item.model }}>
                      {item.model}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.settings.form.apiType")}
                >
                  <Typography.Text>
                    {item.apiType === "DoubaoResponse"
                      ? i18n.text("ai.settings.apiType.doubao")
                      : i18n.text("ai.settings.apiType.chat")}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.settings.form.supportImages")}
                >
                  {item.supportImages ? (
                    <Tag color="green">
                      {i18n.text("ai.settings.supportImages.enabled")}
                    </Tag>
                  ) : (
                    <Tag>{i18n.text("ai.settings.supportImages.disabled")}</Tag>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={i18n.text("ai.settings.form.apiKey")}>
                  {item.apiKey ? (
                    <Tag>{i18n.text("ai.settings.apiKey.configured")}</Tag>
                  ) : (
                    <Typography.Text type="secondary">
                      {i18n.text("ai.settings.apiKey.empty")}
                    </Typography.Text>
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

export default AiModelItem;

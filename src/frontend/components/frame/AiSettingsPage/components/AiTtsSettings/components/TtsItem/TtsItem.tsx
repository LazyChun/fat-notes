import React, { useMemo } from "react";
import styles from "./TtsItem.less";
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
} from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { type TtsItem, setDefaultTts } from "reducers/settings/aiSlice";
import { IconButton, Tip } from "components";

interface TtsItemProps {
  item: TtsItem;
  isDefault: boolean;
  onEdit: (item: TtsItem) => void;
  onDelete: (id: string) => void;
}

const safeJson = (value: unknown): string => {
  if (!value) return "-";
  if (typeof value === "string") return value;
  if (typeof value !== "object") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const TtsItemComp = (props: TtsItemProps) => {
  const { item, isDefault, onEdit, onDelete } = props;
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

  const typeText = (item.type || "").toLowerCase();
  const isSystem = item.id === "system_tts";
  const meta = useMemo(() => {
    if (typeText === "custom") {
      const u = item.url || "-";
      const m = item.method ? String(item.method).toUpperCase() : "POST";
      return `${m} · ${u}`;
    }
    return i18n.text("ai.tts.type.system");
  }, [i18n.locale, item.method, item.url, typeText]);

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
            onClick={() => dispatch(setDefaultTts(item.id))}
          >
            <CheckOutlined />
          </IconButton>
        </Tip>
      )}
      <Tip type={"tooltip"} title={i18n.text("common.edit")}>
        <IconButton type={"icon"} size={24} onClick={() => onEdit(item)}>
          <EditOutlined />
        </IconButton>
      </Tip>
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

  const headersText = safeJson(item.headers);
  const bodyText = safeJson(item.body);
  const sysParamsText = safeJson(item.sysParams);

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
                <Descriptions.Item label={i18n.text("common.type")}>
                  <Tag>{typeText || "-"}</Tag>
                </Descriptions.Item>
                {typeText === "custom" ? (
                  <>
                    <Descriptions.Item
                      label={i18n.text("ai.settings.column.url")}
                    >
                      {item.url ? (
                        <Typography.Text ellipsis={{ tooltip: item.url }}>
                          {item.url}
                        </Typography.Text>
                      ) : (
                        <Typography.Text type="secondary">-</Typography.Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label={i18n.text("ai.mcp.field.method")}>
                      {item.method ? (
                        <Tag>{String(item.method).toUpperCase()}</Tag>
                      ) : (
                        <Typography.Text type="secondary">-</Typography.Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item
                      label={i18n.text("ai.tts.field.headers")}
                    >
                      {headersText !== "-" ? (
                        <Typography.Text ellipsis={{ tooltip: headersText }}>
                          {headersText}
                        </Typography.Text>
                      ) : (
                        <Typography.Text type="secondary">-</Typography.Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label={i18n.text("ai.tts.field.body")}>
                      {bodyText !== "-" ? (
                        <Typography.Text ellipsis={{ tooltip: bodyText }}>
                          {bodyText}
                        </Typography.Text>
                      ) : (
                        <Typography.Text type="secondary">-</Typography.Text>
                      )}
                    </Descriptions.Item>
                  </>
                ) : (
                  <Descriptions.Item
                    label={i18n.text("ai.tts.field.sysParams")}
                  >
                    {sysParamsText !== "-" ? (
                      <Typography.Text ellipsis={{ tooltip: sysParamsText }}>
                        {sysParamsText}
                      </Typography.Text>
                    ) : (
                      <Typography.Text type="secondary">-</Typography.Text>
                    )}
                  </Descriptions.Item>
                )}
              </Descriptions>
            ),
          },
        ]}
      />
    </div>
  );
};

export default TtsItemComp;

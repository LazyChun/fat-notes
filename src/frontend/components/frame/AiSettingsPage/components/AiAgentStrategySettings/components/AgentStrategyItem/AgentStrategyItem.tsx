import React from "react";
import styles from "./AgentStrategyItem.less";
import { Collapse, Descriptions, Popconfirm, Space, Tooltip, Typography } from "antd";
import { DeleteOutlined, EditOutlined, HolderOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { IconButton, Tip } from "components";
import type { AgentStrategyItem } from "reducers/settings/aiSlice";

interface AgentStrategyItemProps {
  item: AgentStrategyItem;
  onEdit: (item: AgentStrategyItem) => void;
  onDelete: (id: string) => void;
}

const AgentStrategyItemComp = (props: AgentStrategyItemProps) => {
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
    const parts: string[] = [];
    if (typeof item.maxIterations === "number") {
      parts.push(`${i18n.text("ai.agentStrategy.field.maxIterations")}: ${item.maxIterations}`);
    }
    if (item.toolChoiceStrategy) {
      parts.push(i18n.text(`ai.agentStrategy.option.toolChoice.${item.toolChoiceStrategy}`));
    }
    if (item.taskDecomposition) {
      parts.push(
        i18n.text(`ai.agentStrategy.option.taskDecomposition.${item.taskDecomposition}`),
      );
    }
    if (item.resultProcessing) {
      parts.push(
        i18n.text(`ai.agentStrategy.option.resultProcessing.${item.resultProcessing}`),
      );
    }
    return parts.join(" · ") || "-";
  })();

  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelMain}>
        <div className={styles.panelTitle}>
          <Typography.Text strong ellipsis={{ tooltip: item.name }}>
            {item.name}
          </Typography.Text>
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

  const terminationText = (() => {
    const list = item.terminationConditions || [];
    if (list.length === 0) return "-";
    return list.map((t) => i18n.text(`ai.agentStrategy.option.termination.${t}`)).join(", ");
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
                <Descriptions.Item label={i18n.text("ai.settings.form.name")}>
                  <Typography.Text ellipsis={{ tooltip: item.name }}>
                    {item.name}
                  </Typography.Text>
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.agentStrategy.field.maxIterations")}
                >
                  {typeof item.maxIterations === "number" ? (
                    <Typography.Text>{item.maxIterations}</Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.agentStrategy.field.toolChoiceStrategy")}
                >
                  {item.toolChoiceStrategy ? (
                    <Typography.Text>
                      {i18n.text(
                        `ai.agentStrategy.option.toolChoice.${item.toolChoiceStrategy}`,
                      )}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.agentStrategy.field.taskDecomposition")}
                >
                  {item.taskDecomposition ? (
                    <Typography.Text>
                      {i18n.text(
                        `ai.agentStrategy.option.taskDecomposition.${item.taskDecomposition}`,
                      )}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.agentStrategy.field.resultProcessing")}
                >
                  {item.resultProcessing ? (
                    <Typography.Text>
                      {i18n.text(
                        `ai.agentStrategy.option.resultProcessing.${item.resultProcessing}`,
                      )}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">-</Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item
                  label={i18n.text("ai.agentStrategy.field.terminationConditions")}
                >
                  <Typography.Text ellipsis={{ tooltip: terminationText }}>
                    {terminationText}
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

export default AgentStrategyItemComp;


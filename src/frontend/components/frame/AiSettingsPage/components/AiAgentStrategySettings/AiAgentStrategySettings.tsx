import React, { useEffect, useMemo, useState } from "react";
import styles from "./AiAgentStrategySettings.less";
import { Button, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { DndContext, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addAgentStrategy,
  deleteAgentStrategy,
  editAgentStrategy,
  reorderAgentStrategies,
  type AgentStrategyItem,
} from "reducers/settings/aiSlice";
import { AiAgentStrategyModal, AgentStrategyItemComp } from "./components";
import AiSettingsEmpty from "../AiSettingsEmpty/AiSettingsEmpty";

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
};

const AiAgentStrategySettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { agentStrategies } = useAppSelector((state) => state.ai);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AgentStrategyItem | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  useEffect(() => {
    setOrderedIds(agentStrategies.map((s) => s.id));
  }, [agentStrategies]);

  const orderedItems = useMemo(() => {
    const map = new Map(agentStrategies.map((s) => [s.id, s]));
    return orderedIds.map((id) => map.get(id)).filter(Boolean) as AgentStrategyItem[];
  }, [agentStrategies, orderedIds]);

  const onAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const onEdit = (item: AgentStrategyItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const onDelete = async (id: string) => {
    try {
      await dispatch(deleteAgentStrategy(id)).unwrap();
      message.success(i18n.text("common.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const onSubmit = async (item: AgentStrategyItem) => {
    try {
      if (editingItem) {
        await dispatch(editAgentStrategy(item)).unwrap();
      } else {
        await dispatch(addAgentStrategy(item)).unwrap();
      }
      message.success(i18n.text("common.success"));
      setModalOpen(false);
      setEditingItem(null);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("ai.settings.title.agentStrategy")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
          {i18n.text("ai.settings.add.agentStrategy")}
        </Button>
      </div>

      <div className={styles.body}>
        {orderedItems.length === 0 ? (
          <AiSettingsEmpty description={i18n.text("ai.settings.empty")} />
        ) : (
      <DndContext
        sensors={sensors}
        onDragEnd={async (event) => {
          const { active, over } = event;
          if (!over || active.id === over.id) return;
          const oldIndex = orderedIds.indexOf(String(active.id));
          const newIndex = orderedIds.indexOf(String(over.id));
          if (oldIndex === -1 || newIndex === -1) return;
          const nextIds = arrayMove(orderedIds, oldIndex, newIndex);
          setOrderedIds(nextIds);
          try {
            await dispatch(reorderAgentStrategies(nextIds)).unwrap();
          } catch (e) {
            message.error(getErrorMessage(e));
          }
        }}
      >
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          {orderedItems.map((it) => (
            <AgentStrategyItemComp
              key={it.id}
              item={it}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </SortableContext>
      </DndContext>
        )}
      </div>

      <AiAgentStrategyModal
        open={modalOpen}
        item={editingItem}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default AiAgentStrategySettings;


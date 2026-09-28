import React, { useEffect, useMemo, useState } from "react";
import styles from "./AiMcpSettings.less";
import { Button, Spin, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addMcpTool,
  deleteMcpTool,
  editMcpTool,
  fetchAiConf,
  reorderMcpTools,
  type McpToolItem,
} from "reducers/settings/aiSlice";

import { AiMcpToolItem, AiMcpToolModal } from "./components";
import AiSettingsEmpty from "../AiSettingsEmpty/AiSettingsEmpty";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove } from "@dnd-kit/sortable";

const AiMcpSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { mcpTools, loading } = useAppSelector((state) => state.ai);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<McpToolItem | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const idsSig = useMemo(
    () => mcpTools.map((it) => it.id).join("|"),
    [mcpTools],
  );
  useEffect(() => {
    setOrderedIds(mcpTools.map((it) => it.id));
  }, [idsSig, mcpTools]);

  const itemsById = useMemo(() => {
    return new Map(mcpTools.map((it) => [it.id, it]));
  }, [mcpTools]);

  const orderedItems = useMemo(() => {
    const list = orderedIds
      .map((id) => itemsById.get(id))
      .filter(Boolean) as McpToolItem[];
    mcpTools.forEach((it) => {
      if (!orderedIds.includes(it.id)) list.push(it);
    });
    return list;
  }, [itemsById, mcpTools, orderedIds]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const isSystemTool = (item: McpToolItem) =>
    item.isSystem === true || item.editable === false;

  const openEdit = (item: McpToolItem) => {
    if (isSystemTool(item)) return;
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    const target = itemsById.get(id);
    if (target && isSystemTool(target)) return;
    try {
      await dispatch(deleteMcpTool(id)).unwrap();
      message.success(i18n.text("ai.settings.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleReorder = async (ids: string[]) => {
    try {
      await dispatch(reorderMcpTools(ids)).unwrap();
    } catch (e) {
      message.error(getErrorMessage(e));
      dispatch(fetchAiConf());
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    if (active.id === over.id) return;
    const oldIndex = orderedIds.indexOf(String(active.id));
    const newIndex = orderedIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const newIds = arrayMove(orderedIds, oldIndex, newIndex);
    setOrderedIds(newIds);
    handleReorder(newIds);
  };

  const handleSubmit = async (values: McpToolItem) => {
    const item = { ...values };
    try {
      if (editingItem) {
        await dispatch(editMcpTool(item)).unwrap();
        message.success(i18n.text("ai.settings.edit.success"));
      } else {
        await dispatch(addMcpTool(item)).unwrap();
        message.success(i18n.text("ai.settings.add.success"));
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("ai.settings.title.mcp")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("ai.settings.add.mcp")}
        </Button>
      </div>
      <div className={styles.body}>
        <Spin spinning={!!loading}>
          {orderedItems.length === 0 ? (
            <AiSettingsEmpty description={i18n.text("ai.settings.empty")} />
          ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={orderedIds}>
            <div>
              {orderedItems.map((item) => (
                <AiMcpToolItem
                  key={item.id}
                  item={item}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
          )}
        </Spin>
      </div>
      <AiMcpToolModal
        open={modalOpen}
        item={editingItem}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSubmit}
      />
    </div>
  );
};

export default AiMcpSettings;

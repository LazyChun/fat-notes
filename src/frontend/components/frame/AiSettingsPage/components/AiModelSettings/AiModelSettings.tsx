import React, { useState, useMemo, useEffect } from "react";
import styles from "./AiModelSettings.less";
import { Button, message, Spin } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addModel,
  deleteModel,
  editModel,
  fetchAiConf,
  reorderModels,
  type ModelItem,
} from "reducers/settings/aiSlice";
import AiModelModal from "./components/AiModelModal/AiModelModal";
import AiModelItem from "./components/AiModelItem/AiModelItem";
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

const DEFAULT_EDGE_PROMPT_MODEL_ID = "edge_prompt_phi4_mini";

const AiModelSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { models, loading } = useAppSelector((state) => state.ai);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ModelItem | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const idsSig = useMemo(() => models.map((it) => it.id).join("|"), [models]);
  useEffect(() => {
    setOrderedIds(models.map((it) => it.id));
  }, [idsSig, models]);

  const itemsById = useMemo(() => {
    return new Map(models.map((it) => [it.id, it]));
  }, [models]);

  const orderedItems = useMemo(() => {
    const list = orderedIds
      .map((id) => itemsById.get(id))
      .filter(Boolean) as ModelItem[];
    models.forEach((it) => {
      if (!orderedIds.includes(it.id)) list.push(it);
    });
    return list;
  }, [models, itemsById, orderedIds]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: ModelItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleClone = async (item: ModelItem) => {
    const clonedItem: ModelItem = {
      ...item,
      id: "new",
      name: `${item.name} (${i18n.text("common.clone")})`,
      isDefault: false,
    };
    try {
      await dispatch(addModel(clonedItem)).unwrap();
      message.success(i18n.text("ai.settings.add.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteModel(id)).unwrap();
      message.success(i18n.text("ai.settings.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleReorder = async (ids: string[]) => {
    try {
      await dispatch(reorderModels(ids)).unwrap();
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

  const handleSubmit = async (values: ModelItem) => {
    const item = { ...values };
    if (editingItem?.id === DEFAULT_EDGE_PROMPT_MODEL_ID) {
      item.id = DEFAULT_EDGE_PROMPT_MODEL_ID;
    }
    try {
      if (editingItem) {
        await dispatch(editModel(item)).unwrap();
        message.success(i18n.text("ai.settings.edit.success"));
      } else {
        await dispatch(addModel(item)).unwrap();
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
        <div className={styles.title}>
          {i18n.text("ai.settings.title.model")}
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("ai.settings.add.model")}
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
                <AiModelItem
                  key={item.id}
                  item={item}
                  isDefault={!!item.isDefault}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onClone={handleClone}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
          )}
        </Spin>
      </div>
      <AiModelModal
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

export default AiModelSettings;

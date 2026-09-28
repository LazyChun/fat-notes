import React, { useEffect, useMemo, useState } from "react";
import styles from "./AiTtsSettings.less";
import { Button, message, Spin } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addTts,
  editTts,
  deleteTts,
  reorderTts,
  fetchAiConf,
  type TtsItem,
} from "reducers/settings/aiSlice";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove } from "@dnd-kit/sortable";
import { AiTtsModal, TtsItemComp } from "./components";
import AiSettingsEmpty from "../AiSettingsEmpty/AiSettingsEmpty";

const AiTtsSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { tts, loading } = useAppSelector((state) => state.ai);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TtsItem | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const idsSig = useMemo(() => tts.map((it) => it.id).join("|"), [tts]);
  useEffect(() => {
    setOrderedIds(tts.map((it) => it.id));
  }, [idsSig, tts]);

  const itemsById = useMemo(() => {
    return new Map(tts.map((it) => [it.id, it]));
  }, [tts]);

  const orderedItems = useMemo(() => {
    const list = orderedIds
      .map((id) => itemsById.get(id))
      .filter(Boolean) as TtsItem[];
    tts.forEach((it) => {
      if (!orderedIds.includes(it.id)) list.push(it);
    });
    return list;
  }, [itemsById, orderedIds, tts]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: TtsItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteTts(id)).unwrap();
      message.success(i18n.text("ai.settings.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleReorder = async (ids: string[]) => {
    try {
      await dispatch(reorderTts(ids)).unwrap();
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

  const handleSubmit = async (item: TtsItem) => {
    try {
      if (editingItem) {
        await dispatch(editTts({ ...editingItem, ...item })).unwrap();
        message.success(i18n.text("ai.settings.edit.success"));
      } else {
        await dispatch(addTts(item)).unwrap();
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
        <div className={styles.title}>{i18n.text("ai.settings.title.tts")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("ai.settings.add.tts")}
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
                <TtsItemComp
                  key={item.id}
                  item={item}
                  isDefault={!!item.isDefault}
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
      <AiTtsModal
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

export default AiTtsSettings;


import React, { useEffect, useMemo, useState } from "react";
import styles from "./AiSkillSettings.less";
import { Button, message, Spin } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSkill,
  deleteSkill,
  editSkill,
  fetchAiConf,
  reorderSkills,
  type SkillItem,
} from "reducers/settings/aiSlice";
import { AiSkillModal, SkillContentDrawer, SkillItemComp } from "./components";
import requests from "@/utils/requests";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove } from "@dnd-kit/sortable";

const AiSkillSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { skills, loading } = useAppSelector((state) => state.ai);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SkillItem | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [contentOpen, setContentOpen] = useState(false);
  const [contentSkill, setContentSkill] = useState<SkillItem | null>(null);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const ensureOk = <T,>(resp: Resp<T>) => {
    if (!resp.isOk) {
      throw new Error(resp.message || "Request failed");
    }
    return resp.data;
  };

  const idsSig = useMemo(() => skills.map((it) => it.id).join("|"), [skills]);
  useEffect(() => {
    setOrderedIds(skills.map((it) => it.id));
  }, [idsSig, skills]);

  const itemsById = useMemo(() => {
    return new Map(skills.map((it) => [it.id, it]));
  }, [skills]);

  const orderedItems = useMemo(() => {
    const list = orderedIds
      .map((id) => itemsById.get(id))
      .filter(Boolean) as SkillItem[];
    skills.forEach((it) => {
      if (!orderedIds.includes(it.id)) list.push(it);
    });
    return list;
  }, [itemsById, orderedIds, skills]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: SkillItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteSkill(id)).unwrap();
      message.success(i18n.text("ai.settings.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleReorder = async (ids: string[]) => {
    try {
      await dispatch(reorderSkills(ids)).unwrap();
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

  const handleSubmit = async (item: SkillItem) => {
    try {
      if (editingItem) {
        await dispatch(editSkill({ ...editingItem, ...item })).unwrap();
        message.success(i18n.text("ai.settings.edit.success"));
      } else {
        await dispatch(addSkill(item)).unwrap();
        message.success(i18n.text("ai.settings.add.success"));
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleEditContent = async (skill: SkillItem, action: string) => {
    try {
      if (action === "openFolder") {
        const resp = await requests.post<{ path: string }>(
          "/app/ai/openSkillFolder",
          { id: skill.id },
        );
        ensureOk(resp);
        return;
      }
      if (action === "drawer") {
        setContentSkill(skill);
        setContentOpen(true);
      }
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("ai.settings.title.skill")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("ai.settings.add.skill")}
        </Button>
      </div>
      <Spin spinning={!!loading}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={orderedIds}>
            <div>
              {orderedItems.map((item) => (
                <SkillItemComp
                  key={item.id}
                  item={item}
                  onEdit={openEdit}
                  onEditContent={handleEditContent}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </Spin>
      <AiSkillModal
        open={modalOpen}
        item={editingItem}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSubmit}
      />
      <SkillContentDrawer
        open={contentOpen}
        skill={contentSkill}
        onClose={() => {
          setContentOpen(false);
          setContentSkill(null);
        }}
      />
    </div>
  );
};

export default AiSkillSettings;

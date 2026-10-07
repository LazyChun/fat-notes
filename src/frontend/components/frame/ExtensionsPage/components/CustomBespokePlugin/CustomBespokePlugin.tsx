/*
 * Bespoke plugin management page — displays the user's bespoke plugins in a
 * card grid (search + new button header), supports build / toggle / delete.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./CustomBespokePlugin.less";
import classnames from "classnames";
import { Empty, Spin, message } from "antd";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { useI18n } from "hooks";
import requests from "@/utils/requests";
import {
  BespokePluginCard,
  CreatePluginModal,
  CustomBespokePluginHeader,
} from "./components";
import type { BespokePluginItem } from "./components/BespokePluginCard/BespokePluginCard";

const applyVisibleOrder = (
  all: BespokePluginItem[],
  nextVisible: BespokePluginItem[],
) => {
  const visibleIds = new Set(nextVisible.map((it) => it.id));
  const queue = [...nextVisible];
  return all.map((it) => (visibleIds.has(it.id) ? queue.shift() || it : it));
};

const CustomBespokePlugin: React.FC = () => {
  const i18n = useI18n();
  const [items, setItems] = useState<BespokePluginItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const orderSeq = useRef(0);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await requests.get<BespokePluginItem[]>(
        "app/bespokePlugin/listBespokePlugins",
      );
      if (resp.isOk && Array.isArray(resp.data)) {
        setItems(resp.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filteredList = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    if (!kw) return items;
    return items.filter((it) => {
      const name = String(it.name || "").toLowerCase();
      const id = String(it.id || "").toLowerCase();
      const desc = String(it.description || "").toLowerCase();
      return name.includes(kw) || id.includes(kw) || desc.includes(kw);
    });
  }, [items, searchText]);

  const handleCreateSuccess = useCallback(() => {
    setCreateOpen(false);
    void reload();
  }, [reload]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const persistOrder = useCallback(
    async (ids: string[]) => {
      const seq = ++orderSeq.current;
      const resp = await requests.post<{ ids?: string[] }>(
        "app/bespokePlugin/reorderBespokePlugins",
        { ids },
      );
      if (seq !== orderSeq.current) return;
      if (!resp.isOk) {
        message.error(resp.message || i18n.text("bespokePlugin.reorder.failed"));
        await reload();
      }
    },
    [i18n, reload],
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = filteredList.findIndex((it) => it.id === String(active.id));
    const newIndex = filteredList.findIndex((it) => it.id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const nextVisible = arrayMove(filteredList, oldIndex, newIndex);
    const nextItems = applyVisibleOrder(items, nextVisible);
    setItems(nextItems);
    void persistOrder(nextItems.map((it) => it.id));
  };

  return (
    <div className={classnames(styles.container)}>
      <CustomBespokePluginHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        onCreate={() => setCreateOpen(true)}
      />

      <div className={styles.content}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {filteredList.length === 0 && !loading ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={filteredList.map((it) => it.id)}
                strategy={rectSortingStrategy}
              >
                <div className={styles.grid}>
                  {filteredList.map((item) => (
                    <BespokePluginCard
                      key={item.id}
                      item={item}
                      onChanged={reload}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </Spin>
      </div>

      <CreatePluginModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </div>
  );
};

export default CustomBespokePlugin;

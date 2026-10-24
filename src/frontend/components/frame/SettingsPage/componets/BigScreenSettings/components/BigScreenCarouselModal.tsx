import React, { useEffect, useMemo, useState } from "react";
import { Form, Input, InputNumber, Modal, Tree } from "antd";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { basic } from "utils";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import type { BigScreenCarousel } from "reducers/settings/settingsSlice";
import CarouselFileRow from "./CarouselFileRow";
import styles from "./BigScreenCarouselModal.less";

interface BigScreenCarouselModalProps {
  open: boolean;
  item: BigScreenCarousel | null;
  onCancel: () => void;
  onSubmit: (item: BigScreenCarousel) => void;
}

interface FileTreeNode {
  key: string;
  title: string;
  children?: FileTreeNode[];
}

const fileLabel = (
  pageInfos: Book.PageInfo[],
  id: string,
  missingText: string,
) => {
  const map = new Map(pageInfos.map((item) => [item.id, item]));
  const names: string[] = [];
  const seen = new Set<string>();
  let current = map.get(id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name || current.id);
    current = current.parentId ? map.get(current.parentId) : undefined;
  }
  return names.length ? names.join(" / ") : missingText;
};

const toTree = (nodes: Book.Catalog[]): FileTreeNode[] => {
  return nodes
    .filter((node) => node.id && node.id !== "new")
    .map((node) => {
      const children = toTree(node.children || []);
      return {
        key: node.id,
        title: node.name || node.id,
        children: children.length ? children : undefined,
      };
    });
};

// 新建或编辑一个轮播：名称、间隔、文件及播放顺序
const BigScreenCarouselModal = (props: BigScreenCarouselModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm<{ name: string; interval: number }>();
  const catalogs = useAppSelector((state) => state.book.catalogs);
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [filesError, setFilesError] = useState("");

  const knownIds = useMemo(() => {
    return new Set(
      pageInfos.map((info) => info.id).filter((id) => id && id !== "new"),
    );
  }, [pageInfos]);

  const treeData = useMemo(() => toTree(catalogs || []), [catalogs]);

  useEffect(() => {
    if (!open) {
      return;
    }
    form.setFieldsValue({
      name: item?.name || "",
      interval: item?.interval || 10,
    });
    setFileIds(item?.fileIds || []);
    setFilesError("");
  }, [form, item, open]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = fileIds.indexOf(String(active.id));
    const newIndex = fileIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    setFileIds(arrayMove(fileIds, oldIndex, newIndex));
  };

  const onCheck = (
    checked: React.Key[] | { checked: React.Key[]; halfChecked: React.Key[] },
  ) => {
    const keys = Array.isArray(checked) ? checked : checked.checked;
    const next = keys.map(String);
    setFileIds((prev) => {
      const missing = prev.filter((id) => !knownIds.has(id));
      const kept = prev.filter((id) => knownIds.has(id) && next.includes(id));
      const added = next.filter((id) => !prev.includes(id));
      return [...missing, ...kept, ...added];
    });
    setFilesError("");
  };

  const missingText = i18n.text(
    "settings.basic.bigScreen.carousel.files.missing",
  );

  return (
    <Modal
      open={open}
      title={i18n.text(
        item
          ? "settings.basic.bigScreen.carousel.edit"
          : "settings.basic.bigScreen.carousel.create",
      )}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      width={640}
      destroyOnHidden
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        if (!fileIds.length) {
          setFilesError(
            i18n.text("settings.basic.bigScreen.carousel.files.required"),
          );
          return;
        }
        onSubmit({
          id: item?.id || basic.uuid(),
          name: values.name.trim(),
          interval: values.interval,
          fileIds,
        });
      }}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label={i18n.text("settings.basic.bigScreen.carousel.name")}
          rules={[
            {
              required: true,
              whitespace: true,
              message: i18n.text(
                "settings.basic.bigScreen.carousel.name.required",
              ),
            },
          ]}
        >
          <Input
            maxLength={64}
            placeholder={i18n.text(
              "settings.basic.bigScreen.carousel.name.placeholder",
            )}
            allowClear
          />
        </Form.Item>
        <Form.Item
          name="interval"
          label={i18n.text("settings.basic.bigScreen.carousel.interval")}
          rules={[
            {
              required: true,
              message: i18n.text(
                "settings.basic.bigScreen.carousel.interval.required",
              ),
            },
          ]}
        >
          <InputNumber
            min={1}
            max={86400}
            precision={0}
            style={{ width: 160 }}
            suffix={i18n.text(
              "settings.basic.bigScreen.carousel.interval.unit",
            )}
          />
        </Form.Item>
      </Form>
      <div className={styles.filesTitle}>
        {i18n.text("settings.basic.bigScreen.carousel.files")}
      </div>
      <div className={styles.filesHint}>
        {i18n.text("settings.basic.bigScreen.carousel.files.hint")}
      </div>
      <div className={styles.tree}>
        <Tree
          checkable
          checkStrictly
          defaultExpandAll
          selectable={false}
          treeData={treeData}
          checkedKeys={{
            checked: fileIds.filter((id) => knownIds.has(id)),
            halfChecked: [],
          }}
          onCheck={onCheck}
        />
      </div>
      <div className={styles.orderList}>
        {fileIds.length === 0 ? (
          <div className={styles.orderEmpty}>
            {i18n.text("settings.basic.bigScreen.carousel.files.empty")}
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
          >
            <SortableContext
              items={fileIds}
              strategy={verticalListSortingStrategy}
            >
              {fileIds.map((id) => (
                <CarouselFileRow
                  key={id}
                  id={id}
                  missing={!knownIds.has(id)}
                  name={fileLabel(pageInfos, id, missingText)}
                  onRemove={(removeId) => {
                    setFileIds((prev) => prev.filter((fileId) => fileId !== removeId));
                  }}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>
      {filesError ? <div className={styles.error}>{filesError}</div> : null}
    </Modal>
  );
};

export default BigScreenCarouselModal;

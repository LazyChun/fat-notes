import React, { useEffect, useMemo, useState } from "react";
import { Button, Drawer, Input, Modal, Spin } from "antd";
import { PlusOutlined } from "@ant-design/icons";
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
import { useI18n } from "hooks";
import {
  onCreateBook,
  onDeleteBook,
  onFetchBooks,
  onRenameBook,
  onReorderBooks,
  onShowBookManage,
} from "reducers/book/bookSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { BookManageItem } from "./components";
import styles from "./BookManageDrawer.less";

const BookManageDrawer = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.book.showManageDrawer);
  const books = useAppSelector((state) => state.book.books);
  const currentBook = useAppSelector((state) => state.book.currentBook);
  const bookSwitching = useAppSelector((state) => state.book.bookSwitching);
  const [orderedNames, setOrderedNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const booksSig = useMemo(() => books.join("|"), [books]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        await dispatch(onFetchBooks());
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [open, dispatch]);

  useEffect(() => {
    setOrderedNames(books);
  }, [books, booksSig]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const onClose = () => {
    dispatch(onShowBookManage(false));
  };

  const handleCreate = () => {
    if (bookSwitching) {
      return;
    }
    dispatch(onCreateBook());
  };

  const handleRename = (name: string) => {
    if (bookSwitching) {
      return;
    }
    let nextName = name;
    Modal.confirm({
      title: i18n.text("common.book.rename.title"),
      content: (
        <div>
          <div style={{ marginBottom: 8 }}>
            {i18n.text("common.book.rename.hint")}
          </div>
          <Input
            autoFocus
            defaultValue={name}
            placeholder={i18n.text("common.book.create.placeholder")}
            onChange={(event) => {
              nextName = event.target.value;
            }}
          />
        </div>
      ),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      onOk: () => {
        const trimmed = nextName.trim();
        if (!trimmed) {
          Modal.error({
            title: i18n.text("common.book.rename.failed"),
            content: i18n.text("common.book.name.invalid"),
          });
          return Promise.reject();
        }
        if (trimmed === name) {
          return;
        }
        return dispatch(onRenameBook({ oldName: name, newName: trimmed }));
      },
    });
  };

  const handleDelete = (name: string) => {
    if (bookSwitching) {
      return;
    }
    dispatch(onDeleteBook(name));
  };

  const handleReorder = (names: string[]) => {
    dispatch(onReorderBooks(names));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = orderedNames.indexOf(String(active.id));
    const newIndex = orderedNames.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    const next = arrayMove(orderedNames, oldIndex, newIndex);
    setOrderedNames(next);
    handleReorder(next);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={i18n.text("common.book.manage.title")}
      placement="right"
      size={420}
      destroyOnHidden
      extra={
        <Button
          type="primary"
          size="small"
          icon={<PlusOutlined />}
          disabled={bookSwitching}
          onClick={handleCreate}
        >
          {i18n.text("common.header.menu.file.newBook")}
        </Button>
      }
    >
      <div className={styles.container}>
        <div className={styles.hint}>{i18n.text("common.book.manage.hint")}</div>
        <Spin spinning={loading || bookSwitching}>
          {orderedNames.length === 0 ? (
            <div className={styles.empty}>
              {i18n.text("common.book.manage.empty")}
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={orderedNames}
                strategy={verticalListSortingStrategy}
              >
                <div className={styles.list}>
                  {orderedNames.map((name) => (
                    <BookManageItem
                      key={name}
                      name={name}
                      isCurrent={name === currentBook}
                      disabled={bookSwitching}
                      canDelete={orderedNames.length > 1}
                      onRename={handleRename}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </Spin>
      </div>
    </Drawer>
  );
};

export default BookManageDrawer;

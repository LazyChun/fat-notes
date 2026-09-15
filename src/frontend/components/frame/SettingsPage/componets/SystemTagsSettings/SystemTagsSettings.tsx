import React, { useMemo, useState } from "react";
import styles from "./SystemTagsSettings.less";
import { Button, Popconfirm, Space, Spin, Table, Tag, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { color } from "utils";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemTag,
  deleteSystemTag,
  editSystemTag,
  type SystemTagItem,
} from "reducers/settings/systemDataSlice";
import { SystemTagModal } from "./components";

const SystemTagsSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { tags, loading } = useAppSelector((s) => s.systemData);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SystemTagItem | null>(null);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: SystemTagItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteSystemTag(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: SystemTagItem) => {
    try {
      const color = typeof values.color === "string" ? values.color : "";
      if (editingItem) {
        await dispatch(
          editSystemTag({ id: values.id, name: values.name, color }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(addSystemTag({ name: values.name, color })).unwrap();
        message.success(i18n.text("systemData.add.success"));
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("systemData.tags.field.name"),
        dataIndex: "name",
        key: "name",
        render: (value: unknown, record: SystemTagItem) => {
          const name = typeof value === "string" ? value : String(value || "");
          const bgColor = record.color?.trim() || "#1677ff";
          const isBgDark = !!color.isDarkColor(bgColor);
          const isBgTransparent = color.isTransparent(bgColor);
          const textColor = isBgTransparent
            ? undefined
            : isBgDark
              ? "#ffffff"
              : "rgba(0,0,0,0.88)";

          return (
            <Tag
              style={{
                backgroundColor: bgColor,
                borderColor: bgColor,
                color: textColor,
              }}
            >
              {name}
            </Tag>
          );
        },
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: SystemTagItem) => {
          return (
            <Space>
              <Button size="small" onClick={() => openEdit(record)}>
                {i18n.text("common.edit")}
              </Button>
              <Popconfirm
                title={i18n.text("systemData.delete.confirm")}
                okText={i18n.text("common.ok")}
                cancelText={i18n.text("common.cancel")}
                onConfirm={() => handleDelete(record.id)}
              >
                <Button danger size="small">
                  {i18n.text("common.delete")}
                </Button>
              </Popconfirm>
            </Space>
          );
        },
      },
    ];
  }, [i18n]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("systemData.tags")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("systemData.tags.add")}
        </Button>
      </div>

      <Spin spinning={!!loading}>
        <Table<SystemTagItem>
          rowKey="id"
          columns={columns}
          dataSource={tags}
          pagination={false}
          size="small"
        />
      </Spin>

      <SystemTagModal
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

export default SystemTagsSettings;

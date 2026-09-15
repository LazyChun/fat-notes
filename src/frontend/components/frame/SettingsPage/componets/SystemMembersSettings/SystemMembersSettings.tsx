import React, { useMemo, useState } from "react";
import styles from "./SystemMembersSettings.less";
import {
  Button,
  Popconfirm,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { color } from "utils";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemMember,
  deleteSystemMember,
  editSystemMember,
  type SystemMemberItem,
  type SystemTagItem,
} from "reducers/settings/systemDataSlice";
import { SystemMemberModal } from "./components";

const SystemMembersSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { members, tags, loading } = useAppSelector((s) => s.systemData);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SystemMemberItem | null>(null);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: SystemMemberItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteSystemMember(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: SystemMemberItem) => {
    try {
      const tagIds = Array.isArray(values.tagIds)
        ? values.tagIds.filter((id) => typeof id === "string")
        : [];
      if (editingItem) {
        await dispatch(
          editSystemMember({
            id: values.id,
            name: values.name,
            phone: values.phone ?? undefined,
            email: values.email ?? undefined,
            tagIds,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(
          addSystemMember({
            name: values.name,
            phone: values.phone ?? undefined,
            email: values.email ?? undefined,
            tagIds,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.add.success"));
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const tagsMap = useMemo(() => {
    const map = new Map<string, SystemTagItem>();
    tags.forEach((t) => map.set(t.id, t));
    return map;
  }, [tags]);

  const renderColoredTag = (tag: SystemTagItem) => {
    const bgColor = tag.color?.trim() || "#1677ff";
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
          marginInlineEnd: 0,
        }}
      >
        {tag.name}
      </Tag>
    );
  };

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("systemData.members.field.name"),
        dataIndex: "name",
        key: "name",
        width: 220,
      },
      {
        title: i18n.text("systemData.members.field.phone"),
        dataIndex: "phone",
        key: "phone",
        width: 200,
      },
      {
        title: i18n.text("systemData.members.field.email"),
        dataIndex: "email",
        key: "email",
        width: 260,
      },
      {
        title: i18n.text("systemData.members.field.tags"),
        dataIndex: "tagIds",
        key: "tagIds",
        width: 360,
        render: (value: unknown) => {
          const ids = Array.isArray(value)
            ? value.filter((v) => typeof v === "string")
            : [];
          if (ids.length === 0) return null;
          const tagItems = ids
            .map((id) => tagsMap.get(id))
            .filter((t): t is SystemTagItem => !!t);
          const names = tagItems
            .map((t) => t.name)
            .filter(Boolean)
            .join(", ");

          return (
            <Tooltip
              title={
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {tagItems.map((t) => (
                    <span key={t.id}>{renderColoredTag(t)}</span>
                  ))}
                </div>
              }
              getPopupContainer={() => document.body}
            >
              <div className={styles.tagsCell}>
                <Typography.Text className={styles.tagsText} ellipsis={true}>
                  {names}
                </Typography.Text>
              </div>
            </Tooltip>
          );
        },
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: SystemMemberItem) => {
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
  }, [i18n, tagsMap]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("systemData.members")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("systemData.members.add")}
        </Button>
      </div>

      <Spin spinning={!!loading}>
        <Table<SystemMemberItem>
          rowKey="id"
          columns={columns}
          dataSource={members}
          pagination={false}
          size="small"
        />
      </Spin>

      <SystemMemberModal
        open={modalOpen}
        item={editingItem}
        tags={tags}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSubmit}
      />
    </div>
  );
};

export default SystemMembersSettings;

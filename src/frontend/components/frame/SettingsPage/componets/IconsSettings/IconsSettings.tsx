import React, { useMemo, useState } from "react";
import styles from "./IconsSettings.less";
import {
  Button,
  Input,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  message,
} from "antd";
import * as AntIcons from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addIcon,
  deleteIcon,
  editIcon,
  type IconItem,
  type IconSourceType,
} from "reducers/settings/componentConfSlice";
import { IconModal } from "./components";

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const IconsSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { icons, loadingIcons } = useAppSelector((s) => s.componentConf);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<IconItem | null>(null);
  const [keywordFilter, setKeywordFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | IconSourceType>("all");

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: IconItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteIcon(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: IconItem) => {
    try {
      const nextName = String(values.name || "").trim();
      const nameKey = nextName.toLowerCase();
      const excludeId = editingItem ? values.id : null;
      const isDup = (icons || []).some((it) => {
        if (excludeId && it.id === excludeId) return false;
        return (
          String(it.name || "")
            .trim()
            .toLowerCase() === nameKey
        );
      });
      if (isDup) {
        message.error(i18n.text("components.icons.field.name.duplicate"));
        return;
      }

      if (editingItem) {
        await dispatch(
          editIcon({
            id: values.id,
            name: values.name,
            description: values.description ?? null,
            iconType: values.iconType,
            icon: values.icon ?? null,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(
          addIcon({
            name: values.name,
            description: values.description ?? null,
            iconType: values.iconType,
            icon: values.icon ?? null,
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

  const filteredIcons = useMemo(() => {
    const keyword = keywordFilter.trim().toLowerCase();
    return (icons || []).filter((it) => {
      if (typeFilter !== "all" && it.iconType !== typeFilter) return false;
      if (!keyword) return true;
      const name = String(it.name || "").toLowerCase();
      const desc = String(it.description || "").toLowerCase();
      return name.includes(keyword) || desc.includes(keyword);
    });
  }, [icons, keywordFilter, typeFilter]);

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("components.icons.field.icon"),
        dataIndex: "icon",
        key: "icon",
        width: 80,
        render: (_: unknown, record: IconItem) => {
          if (record.icon) {
            return (
              <span
                style={{
                  display: "inline-flex",
                  width: 24,
                  height: 24,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                dangerouslySetInnerHTML={{ __html: record.icon }}
              />
            );
          }
          if (record.iconType === "builtin") {
            const C = antIconMap[record.name];
            if (!C) return "-";
            return <C style={{ fontSize: 18 }} />;
          }
          return "-";
        },
      },
      {
        title: i18n.text("components.icons.field.name"),
        dataIndex: "name",
        key: "name",
        width: 260,
      },
      {
        title: i18n.text("components.icons.field.description"),
        dataIndex: "description",
        key: "description",
      },
      {
        title: i18n.text("components.icons.field.type"),
        dataIndex: "iconType",
        key: "iconType",
        width: 140,
        render: (value: unknown) => {
          const v = value === "custom" ? "custom" : "builtin";
          const text =
            v === "custom"
              ? i18n.text("components.icons.type.custom")
              : i18n.text("components.icons.type.builtin");
          return <Tag>{text}</Tag>;
        },
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: IconItem) => {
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
        <div className={styles.title}>{i18n.text("components.icons")}</div>
        <div className={styles.headerRight}>
          <div className={styles.filters}>
            <Input
              className={styles.filterInput}
              value={keywordFilter}
              allowClear={true}
              placeholder={i18n.text("components.icons.filter.keyword")}
              onChange={(e) => setKeywordFilter(e.target.value)}
            />
            <Select
              className={styles.filterSelect}
              value={typeFilter}
              onChange={(v) => setTypeFilter(v)}
              options={[
                {
                  label: i18n.text("components.icons.filter.type.all"),
                  value: "all",
                },
                {
                  label: i18n.text("components.icons.type.builtin"),
                  value: "builtin",
                },
                {
                  label: i18n.text("components.icons.type.custom"),
                  value: "custom",
                },
              ]}
            />
          </div>

          <Button
            type="primary"
            icon={<AntIcons.PlusOutlined />}
            onClick={openAdd}
          >
            {i18n.text("components.icons.add")}
          </Button>
        </div>
      </div>

      <Spin spinning={!!loadingIcons}>
        <Table<IconItem>
          rowKey="id"
          columns={columns}
          dataSource={filteredIcons}
          size="small"
          pagination={{ pageSizeOptions: [10, 20, 50, 100, 1000] }}
        />
      </Spin>

      <IconModal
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

export default IconsSettings;

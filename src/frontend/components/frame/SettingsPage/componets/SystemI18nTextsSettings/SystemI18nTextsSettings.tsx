import React, { useMemo, useState } from "react";
import styles from "./SystemI18nTextsSettings.less";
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
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemI18nText,
  deleteSystemI18nText,
  editSystemI18nText,
  type SystemTagItem,
  type SystemI18nTextItem,
} from "reducers/settings/systemDataSlice";
import { time } from "utils";
import { SystemI18nTextModal } from "./components";
import { TagsSelector } from "components";

const SystemI18nTextsSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { i18nTexts, tags, loading } = useAppSelector((s) => s.systemData);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SystemI18nTextItem | null>(
    null,
  );
  const [prefixFilter, setPrefixFilter] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [textFilter, setTextFilter] = useState("");

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: SystemI18nTextItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteSystemI18nText(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: SystemI18nTextItem) => {
    try {
      if (editingItem) {
        await dispatch(
          editSystemI18nText({
            id: values.id,
            prefix: values.prefix,
            text: values.text,
            tags: values.tags || [],
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(
          addSystemI18nText({
            prefix: values.prefix,
            text: values.text,
            tags: values.tags || [],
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

  const prefixOptions = useMemo(() => {
    const uniq = new Set<string>();
    (i18nTexts || []).forEach((item) => {
      const prefix = String(item.prefix || "").trim();
      if (prefix) uniq.add(prefix);
    });
    return Array.from(uniq)
      .sort((a, b) => a.localeCompare(b))
      .map((prefix) => ({ label: prefix, value: prefix }));
  }, [i18nTexts]);

  const tagMetaMap = useMemo(() => {
    const byId = new Map<string, SystemTagItem>();
    const byName = new Map<string, SystemTagItem>();
    (tags || []).forEach((tag) => {
      const id = String(tag.id || "").trim();
      const name = String(tag.name || "").trim();
      if (id) byId.set(id, tag);
      if (name) byName.set(name, tag);
    });
    return { byId, byName };
  }, [tags]);

  const filteredItems = useMemo(() => {
    const textKeyword = textFilter.trim().toLowerCase();
    const selectedPrefixes = new Set(
      (prefixFilter || []).map((prefix) => String(prefix || "").trim()),
    );
    const selectedTagIds = (tagFilter || [])
      .map((tagId) => String(tagId || "").trim())
      .filter(Boolean);
    const tagNameById = new Map<string, string>();
    (tags || []).forEach((tag: SystemTagItem) => {
      const id = String(tag.id || "").trim();
      const name = String(tag.name || "").trim();
      if (id && name) tagNameById.set(id, name);
    });
    const selectedTags = new Set(
      selectedTagIds.flatMap((tagId) => {
        const mappedName = tagNameById.get(tagId);
        return mappedName ? [tagId, mappedName] : [tagId];
      }),
    );
    return (i18nTexts || []).filter((item) => {
      const prefix = String(item.prefix || "").trim();
      const prefixMatched =
        selectedPrefixes.size === 0 ? true : selectedPrefixes.has(prefix);
      const itemTags = Array.isArray(item.tags)
        ? item.tags.map((tag) => String(tag || "").trim()).filter(Boolean)
        : [];
      const tagMatched =
        selectedTags.size === 0
          ? true
          : itemTags.some((tag) => selectedTags.has(tag));
      const zhText = String(item.text?.zh_CN || "").toLowerCase();
      const enText = String(item.text?.en_US || "").toLowerCase();
      const textMatched = !textKeyword
        ? true
        : zhText.includes(textKeyword) || enText.includes(textKeyword);
      return prefixMatched && tagMatched && textMatched;
    });
  }, [i18nTexts, prefixFilter, tagFilter, tags, textFilter]);

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("systemData.i18nTexts.field.id"),
        dataIndex: "id",
        key: "id",
        width: 260,
        ellipsis: true,
      },
      {
        title: i18n.text("systemData.i18nTexts.field.prefix"),
        dataIndex: "prefix",
        key: "prefix",
        width: 220,
        ellipsis: true,
      },
      {
        title: i18n.text("systemData.i18nTexts.field.textZh"),
        dataIndex: ["text", "zh_CN"],
        key: "text.zh_CN",
        ellipsis: true,
      },
      {
        title: i18n.text("systemData.i18nTexts.field.textEn"),
        dataIndex: ["text", "en_US"],
        key: "text.en_US",
        ellipsis: true,
      },
      {
        title: i18n.text("systemData.i18nTexts.field.tags"),
        dataIndex: "tags",
        key: "tags",
        width: 260,
        render: (value: unknown) => {
          const itemTags = Array.isArray(value)
            ? value.filter((it) => typeof it === "string" && it.trim())
            : [];
          if (itemTags.length === 0) return "-";
          return (
            <Space size={[4, 4]} wrap={true}>
              {itemTags.map((tagValue) => {
                const key = String(tagValue || "");
                const found =
                  tagMetaMap.byId.get(key) || tagMetaMap.byName.get(key);
                return (
                  <Tag key={key} color={found?.color || undefined}>
                    {found?.name || key}
                  </Tag>
                );
              })}
            </Space>
          );
        },
      },
      {
        title: i18n.text("systemData.i18nTexts.field.createdAt"),
        dataIndex: "createdAt",
        key: "createdAt",
        width: 180,
        render: (value: number | null) => (value ? time.format(value) : "--"),
      },
      {
        title: i18n.text("systemData.i18nTexts.field.updatedAt"),
        dataIndex: "updatedAt",
        key: "updatedAt",
        width: 180,
        render: (value: number | null) => (value ? time.format(value) : "--"),
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        fixed: "right" as const,
        render: (_: unknown, record: SystemI18nTextItem) => {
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
  }, [i18n, tagMetaMap]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>{i18n.text("systemData.i18nTexts")}</div>
        <div className={styles.headerRight}>
          <Input
            className={styles.filterInput}
            value={textFilter}
            allowClear={true}
            placeholder={i18n.text("systemData.i18nTexts.filter.text")}
            onChange={(e) => setTextFilter(e.target.value)}
          />
          <Select
            className={styles.filterInput}
            value={prefixFilter}
            mode="multiple"
            allowClear={true}
            options={prefixOptions}
            placeholder={i18n.text("systemData.i18nTexts.filter.prefix")}
            onChange={(values) => setPrefixFilter(values)}
            optionFilterProp="label"
          />
          <TagsSelector
            className={styles.filterInput}
            style={{ width: 180 }}
            value={tagFilter}
            onChange={(values) => setTagFilter(values)}
            placeholderTextId="systemData.i18nTexts.filter.tags"
            allowClear={true}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
            {i18n.text("systemData.i18nTexts.add")}
          </Button>
        </div>
      </div>

      <Spin spinning={!!loading}>
        <Table<SystemI18nTextItem>
          rowKey="id"
          columns={columns}
          dataSource={filteredItems}
          size="small"
          pagination={{ pageSizeOptions: [10, 20, 50, 100, 1000] }}
          scroll={{ x: 1680 }}
        />
      </Spin>

      <SystemI18nTextModal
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

export default SystemI18nTextsSettings;

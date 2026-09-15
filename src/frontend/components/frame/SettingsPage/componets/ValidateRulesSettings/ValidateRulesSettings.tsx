import React, { useMemo, useState } from "react";
import styles from "./ValidateRulesSettings.less";
import { Button, Input, Popconfirm, Space, Spin, Table, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addValidateRule,
  deleteValidateRule,
  editValidateRule,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import { ValidateRuleModal } from "./components";

const ValidateRulesSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { validateRules, loadingValidateRules } = useAppSelector(
    (s) => s.componentConf,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ValidateRuleItem | null>(null);
  const [keywordFilter, setKeywordFilter] = useState("");

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: ValidateRuleItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteValidateRule(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: ValidateRuleItem) => {
    try {
      if (editingItem) {
        await dispatch(
          editValidateRule({
            id: values.id,
            name: values.name,
            description: values.description ?? null,
            errorMessage: values.errorMessage ?? null,
            validateFn: values.validateFn,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(
          addValidateRule({
            name: values.name,
            description: values.description ?? null,
            errorMessage: values.errorMessage ?? null,
            validateFn: values.validateFn,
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

  const filteredRules = useMemo(() => {
    const keyword = keywordFilter.trim().toLowerCase();
    if (!keyword) return validateRules || [];
    return (validateRules || []).filter((it) => {
      const name = String(it.name || "").toLowerCase();
      const desc = String(it.description || "").toLowerCase();
      const err = String(it.errorMessage || "").toLowerCase();
      return (
        name.includes(keyword) ||
        desc.includes(keyword) ||
        err.includes(keyword)
      );
    });
  }, [keywordFilter, validateRules]);

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("components.validateRules.field.name"),
        dataIndex: "name",
        key: "name",
        ellipsis: true,
      },
      {
        title: i18n.text("components.validateRules.field.description"),
        dataIndex: "description",
        key: "description",
        ellipsis: true,
      },
      {
        title: i18n.text("components.validateRules.field.errorMessage"),
        dataIndex: "errorMessage",
        key: "errorMessage",
        ellipsis: true,
      },
      {
        title: i18n.text("components.validateRules.field.validateFn"),
        dataIndex: "validateFn",
        key: "validateFn",
        width: 320,
        ellipsis: true,
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: ValidateRuleItem) => {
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
        <div className={styles.title}>
          {i18n.text("components.validateRules")}
        </div>
        <div className={styles.headerRight}>
          <Input
            className={styles.filterInput}
            value={keywordFilter}
            allowClear={true}
            placeholder={i18n.text("components.validateRules.filter.keyword")}
            onChange={(e) => setKeywordFilter(e.target.value)}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
            {i18n.text("components.validateRules.add")}
          </Button>
        </div>
      </div>

      <Spin spinning={!!loadingValidateRules}>
        <Table<ValidateRuleItem>
          rowKey="id"
          columns={columns}
          dataSource={filteredRules}
          size="small"
          pagination={{ pageSizeOptions: [10, 20, 50, 100, 1000] }}
        />
      </Spin>

      <ValidateRuleModal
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

export default ValidateRulesSettings;

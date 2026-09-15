import React, { useMemo, useState } from "react";
import styles from "./SystemVariablesSettings.less";
import { Button, Popconfirm, Space, Spin, Table, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemVar,
  deleteSystemVar,
  editSystemVar,
  type SystemVarItem,
} from "reducers/settings/systemDataSlice";
import { SystemVarModal } from "./components";

const SystemVariablesSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { variables, loading } = useAppSelector((s) => s.systemData);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SystemVarItem | null>(null);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: SystemVarItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteSystemVar(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  };

  const handleSubmit = async (values: SystemVarItem) => {
    try {
      if (editingItem) {
        await dispatch(
          editSystemVar({
            id: values.id,
            name: values.name,
            value: values.value,
            description: values.description ?? undefined,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(
          addSystemVar({
            name: values.name,
            value: values.value,
            description: values.description ?? undefined,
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

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("systemData.variables.field.name"),
        dataIndex: "name",
        key: "name",
        width: 220,
      },
      {
        title: i18n.text("systemData.variables.field.value"),
        dataIndex: "value",
        key: "value",
        width: 260,
      },
      {
        title: i18n.text("systemData.variables.field.description"),
        dataIndex: "description",
        key: "description",
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: SystemVarItem) => {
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
        <div className={styles.title}>{i18n.text("systemData.variables")}</div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          {i18n.text("systemData.variables.add")}
        </Button>
      </div>

      <Spin spinning={!!loading}>
        <Table<SystemVarItem>
          rowKey="id"
          columns={columns}
          dataSource={variables}
          pagination={false}
          size="small"
        />
      </Spin>

      <SystemVarModal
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

export default SystemVariablesSettings;

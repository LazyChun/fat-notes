/**
 * 组件添加栏配置项列表：新增、编辑、应用与删除
 *
 * @author By AICode
 * @date 2026-10-11
 */
import React, { useMemo, useState } from "react";
import styles from "./AddBarSettings.less";
import { Button, Input, Popconfirm, Space, Spin, Table, Tag, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addAddBarLayout,
  applyAddBarLayout,
  deleteAddBarLayout,
  editAddBarLayout,
  unapplyAddBarLayout,
  type AddBarLayoutItem,
} from "reducers/settings/componentConfSlice";
import AddBarLayoutDrawer, {
  type AddBarLayoutSubmitValues,
} from "./components/AddBarLayoutDrawer/AddBarLayoutDrawer";

// 状态列宽度 - By AICode
const STATUS_COLUMN_WIDTH = 100;
// 操作列宽度 - By AICode
const ACTION_COLUMN_WIDTH = 248;

// 组件添加栏配置页 - By AICode
const AddBarSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { addBarLayouts, loadingAddBarLayouts } = useAppSelector(
    (state) => state.componentConf,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AddBarLayoutItem | null>(null);
  const [keywordFilter, setKeywordFilter] = useState("");
  const [actingId, setActingId] = useState("");

  // 把请求错误转成提示文案 - By AICode
  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  // 打开新建配置 - By AICode
  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  // 打开编辑配置 - By AICode
  const openEdit = (item: AddBarLayoutItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  // 删除配置；正在应用的配置删除后添加栏回到默认 - By AICode
  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteAddBarLayout(id)).unwrap();
      message.success(i18n.text("systemData.delete.success"));
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };

  // 应用配置，其他配置会被取消应用 - By AICode
  const handleApply = async (id: string) => {
    setActingId(id);
    try {
      await dispatch(applyAddBarLayout(id)).unwrap();
      message.success(i18n.text("components.addBar.apply.success"));
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setActingId("");
    }
  };

  // 取消应用，添加栏回到默认顺序和全部显示 - By AICode
  const handleUnapply = async (id: string) => {
    setActingId(id);
    try {
      await dispatch(unapplyAddBarLayout(id)).unwrap();
      message.success(i18n.text("components.addBar.unapply.success"));
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setActingId("");
    }
  };

  // 提交新建或编辑 - By AICode
  const handleSubmit = async (values: AddBarLayoutSubmitValues) => {
    try {
      if (editingItem) {
        await dispatch(
          editAddBarLayout({
            id: editingItem.id,
            ...values,
          }),
        ).unwrap();
        message.success(i18n.text("systemData.edit.success"));
      } else {
        await dispatch(addAddBarLayout(values)).unwrap();
        message.success(i18n.text("systemData.add.success"));
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (error) {
      message.error(getErrorMessage(error));
      throw error;
    }
  };

  const filteredLayouts = useMemo(() => {
    const keyword = keywordFilter.trim().toLowerCase();
    if (!keyword) return addBarLayouts || [];
    return (addBarLayouts || []).filter((item) => {
      const name = String(item.name || "").toLowerCase();
      const desc = String(item.description || "").toLowerCase();
      return name.includes(keyword) || desc.includes(keyword);
    });
  }, [addBarLayouts, keywordFilter]);

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("components.addBar.field.name"),
        dataIndex: "name",
        key: "name",
        ellipsis: true,
      },
      {
        title: i18n.text("components.addBar.field.description"),
        dataIndex: "description",
        key: "description",
        ellipsis: true,
      },
      {
        title: i18n.text("components.addBar.field.status"),
        dataIndex: "applied",
        key: "applied",
        width: STATUS_COLUMN_WIDTH,
        render: (applied: boolean) =>
          applied ? (
            <Tag color="blue">{i18n.text("components.addBar.applied")}</Tag>
          ) : (
            <span>{i18n.text("components.addBar.unapplied")}</span>
          ),
      },
      {
        title: i18n.text("systemData.table.actions"),
        key: "actions",
        width: ACTION_COLUMN_WIDTH,
        render: (_: unknown, record: AddBarLayoutItem) => {
          return (
            <Space>
              <Button size="small" onClick={() => openEdit(record)}>
                {i18n.text("common.edit")}
              </Button>
              {record.applied ? (
                <Button
                  size="small"
                  loading={actingId === record.id}
                  onClick={() => handleUnapply(record.id)}
                >
                  {i18n.text("components.addBar.unapply")}
                </Button>
              ) : (
                <Button
                  size="small"
                  type="primary"
                  loading={actingId === record.id}
                  onClick={() => handleApply(record.id)}
                >
                  {i18n.text("components.addBar.apply")}
                </Button>
              )}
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
  }, [actingId, i18n]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <div className={styles.title}>{i18n.text("components.addBar")}</div>
          <div className={styles.desc}>{i18n.text("components.addBar.desc")}</div>
        </div>
        <div className={styles.headerRight}>
          <Input
            className={styles.filterInput}
            value={keywordFilter}
            allowClear
            placeholder={i18n.text("components.addBar.filter.keyword")}
            onChange={(event) => setKeywordFilter(event.target.value)}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
            {i18n.text("components.addBar.add")}
          </Button>
        </div>
      </div>
      <Spin spinning={!!loadingAddBarLayouts}>
        <Table<AddBarLayoutItem>
          rowKey="id"
          columns={columns}
          dataSource={filteredLayouts}
          size="small"
          pagination={{ pageSizeOptions: [10, 20, 50, 100, 1000] }}
        />
      </Spin>
      <AddBarLayoutDrawer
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

export default AddBarSettings;

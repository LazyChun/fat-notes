import React, { useMemo, useState } from "react";
import { Button, Popconfirm, Space, Switch, Table, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchBigScreen,
  saveBigScreen,
  type BigScreenCarousel,
  type BigScreenConfig,
} from "reducers/settings/settingsSlice";
import { BigScreenCarouselModal } from "./components";
import styles from "./BigScreenSettings.less";

const getErrorMessage = (err: unknown, fallback: string) => {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === "string" && err) {
    return err;
  }
  return fallback;
};

// 基础设置里的大屏：预览开关、轮播开关和轮播列表
const BigScreenSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const config = useAppSelector((state) => state.settings.bigScreen);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BigScreenCarousel | null>(
    null,
  );

  const persist = async (next: BigScreenConfig) => {
    try {
      await dispatch(saveBigScreen(next)).unwrap();
      return true;
    } catch (error) {
      message.error(
        getErrorMessage(error, i18n.text("common.save.failed")),
      );
      dispatch(fetchBigScreen());
      return false;
    }
  };

  const onSubmit = async (item: BigScreenCarousel) => {
    const exists = config.carousels.some((carousel) => carousel.id === item.id);
    const carousels = exists
      ? config.carousels.map((carousel) =>
          carousel.id === item.id ? item : carousel,
        )
      : [...config.carousels, item];
    const saved = await persist({ ...config, carousels });
    if (saved) {
      setModalOpen(false);
      setEditingItem(null);
    }
  };

  const onDelete = async (id: string) => {
    await persist({
      ...config,
      carousels: config.carousels.filter((carousel) => carousel.id !== id),
    });
  };

  const columns = useMemo(() => {
    return [
      {
        title: i18n.text("settings.basic.bigScreen.carousel.name"),
        dataIndex: "name",
        key: "name",
      },
      {
        title: i18n.text("settings.basic.bigScreen.carousel.files"),
        key: "files",
        width: 120,
        render: (_: unknown, record: BigScreenCarousel) => record.fileIds.length,
      },
      {
        title: i18n.text("settings.basic.bigScreen.carousel.interval"),
        key: "interval",
        width: 140,
        render: (_: unknown, record: BigScreenCarousel) =>
          `${record.interval} ${i18n.text("settings.basic.bigScreen.carousel.interval.unit")}`,
      },
      {
        title: i18n.text("common.operation"),
        key: "actions",
        width: 160,
        render: (_: unknown, record: BigScreenCarousel) => (
          <Space>
            <Button
              size="small"
              onClick={() => {
                setEditingItem(record);
                setModalOpen(true);
              }}
            >
              {i18n.text("common.edit")}
            </Button>
            <Popconfirm
              title={i18n.text(
                "settings.basic.bigScreen.carousel.delete.confirm",
              )}
              okText={i18n.text("common.ok")}
              cancelText={i18n.text("common.cancel")}
              onConfirm={() => onDelete(record.id)}
            >
              <Button danger size="small">
                {i18n.text("common.delete")}
              </Button>
            </Popconfirm>
          </Space>
        ),
      },
    ];
    // onDelete 读取的是当前 config，列随轮播列表一起更新
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, i18n]);

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <div className={styles.switchRow}>
          <div className={styles.title}>
            {i18n.text("settings.basic.bigScreen.preview")}
          </div>
          <Switch
            checked={config.previewEnabled}
            onChange={(checked) => {
              persist({ ...config, previewEnabled: checked });
            }}
          />
        </div>
        <div className={styles.desc}>
          {i18n.text("settings.basic.bigScreen.preview.desc")}
        </div>
      </div>
      <div className={styles.section}>
        <div className={styles.switchRow}>
          <div className={styles.title}>
            {i18n.text("settings.basic.bigScreen.carousel")}
          </div>
          <Switch
            checked={config.carouselEnabled}
            onChange={(checked) => {
              persist({ ...config, carouselEnabled: checked });
            }}
          />
        </div>
        <div className={styles.desc}>
          {i18n.text("settings.basic.bigScreen.carousel.desc")}
        </div>
      </div>
      <div>
        <div className={styles.header}>
          <div className={styles.title}>
            {i18n.text("settings.basic.bigScreen.carousel.list")}
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
          >
            {i18n.text("settings.basic.bigScreen.carousel.create")}
          </Button>
        </div>
        <Table<BigScreenCarousel>
          rowKey="id"
          size="small"
          pagination={false}
          columns={columns}
          dataSource={config.carousels}
          locale={{
            emptyText: i18n.text("settings.basic.bigScreen.carousel.empty"),
          }}
        />
      </div>
      <BigScreenCarouselModal
        open={modalOpen}
        item={editingItem}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default BigScreenSettings;

import React from "react";
import styles from "./FatHubCollectionCard.less";
import classnames from "classnames";
import { Button, Space, message } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";
import {
  COLLECTION_INSTALL_TYPES,
  describeCollectionInstall,
  type CollectionInstallResult,
} from "../../../collectionInstall";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

export interface FatHubCollectionItem {
  collectionId: string;
  collectionName: string;
  collectionDescription: string;
  collectionIcon?: string;
  collectionVersion?: string;
  version?: string;
  catalogSource?: string;
  items?: Array<{ id?: string; type?: string; name?: string }>;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface FatHubCollectionCardProps {
  item: FatHubCollectionItem;
}

const FatHubCollectionCard: React.FC<FatHubCollectionCardProps> = ({ item }) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const extensionId = String(item.collectionId || "").trim();
  const installInfo = useAppSelector(
    (state) => state.extensionInstall.installInfoByExtensionId[extensionId],
  );
  const [operating, setOperating] = React.useState(false);
  const title = item.collectionName || extensionId;
  const memberCount = Array.isArray(item.items) ? item.items.length : 0;
  const isInstalled = !!installInfo;
  const fallbackIconText = (title || "?").trim().charAt(0).toUpperCase() || "?";

  const refreshInstallInfo = React.useCallback(async () => {
    await dispatch(
      getInstallInfo({
        extensionTypes: [...COLLECTION_INSTALL_TYPES],
      }),
    );
  }, [dispatch]);

  const handleInstall = async () => {
    if (!extensionId || operating) return;
    if (memberCount <= 0) {
      message.error(i18n.text("extensions.fatHub.collections.install.empty"));
      return;
    }
    setOperating(true);
    try {
      const resp = await $.post<CollectionInstallResult>(
        "app/extension/installCollection",
        { id: extensionId, source: "catalog" },
      );
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("extensions.fatHub.collections.install.failed"),
        );
        return;
      }
      const described = describeCollectionInstall(
        (id, params) => i18n.text(id, params),
        resp.data,
      );
      message[described.level](described.text);
      await refreshInstallInfo();
    } finally {
      setOperating(false);
    }
  };

  const handleUninstall = async () => {
    if (!extensionId || operating) return;
    const ok = await $.confirm(
      i18n.text("extensions.fatHub.collections.uninstall.button"),
      i18n.text("extensions.fatHub.collections.uninstall.confirm"),
      {
        okText: i18n.text("common.ok"),
        cancelText: i18n.text("common.cancel"),
      },
    );
    if (!ok) return;
    setOperating(true);
    try {
      const resp = await $.post("app/extension/uninstallCollection", {
        id: extensionId,
        source: "catalog",
      });
      if (!resp.isOk) {
        message.error(
          resp.message ||
            i18n.text("extensions.fatHub.collections.uninstall.failed"),
        );
        return;
      }
      message.success(
        i18n.text("extensions.fatHub.collections.uninstall.success"),
      );
      await refreshInstallInfo();
    } finally {
      setOperating(false);
    }
  };

  return (
    <div className={classnames(styles.card)} title={title}>
      <div className={styles.topRow}>
        <div className={styles.headLeft}>
          <div className={styles.iconWrap}>
            <span className={styles.iconFallback}>{fallbackIconText}</span>
          </div>
          <div className={styles.titleWrap}>
            <div className={styles.title}>{title}</div>
          </div>
        </div>
        <div className={styles.tags}>
          <Space size={6} wrap>
            <Button
              type="primary"
              size="small"
              loading={operating}
              onClick={() => {
                void handleInstall();
              }}
            >
              {i18n.text(
                isInstalled
                  ? "extensions.fatHub.collections.reinstall.button"
                  : "extensions.fatHub.collections.install.button",
              )}
            </Button>
            {isInstalled ? (
              <Button
                danger
                size="small"
                loading={operating}
                onClick={() => {
                  void handleUninstall();
                }}
              >
                {i18n.text("extensions.fatHub.collections.uninstall.button")}
              </Button>
            ) : null}
          </Space>
        </div>
      </div>
      <div className={styles.desc}>{item.collectionDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.collections.version")}:{" "}
          {item.collectionVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.collections.members", {
            count: String(memberCount),
          })}
        </span>
      </div>
    </div>
  );
};

export default FatHubCollectionCard;

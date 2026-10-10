import React from "react";
import styles from "./FatHubAppCard.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { CacheImg } from "components";
import { Install } from "./components";
import LocalSourceTag from "../../../LocalSourceTag/LocalSourceTag";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

interface FatHubAppItem {
  appId: string;
  catalogSource?: string;
  appName: string;
  appSlug: string;
  appDescription: string;
  appIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  appCategory: string;
  appStatus: string;
  appVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  appCreatedAt: number;
  appUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface FatHubAppCardProps {
  item: FatHubAppItem;
}

const formatTs = (timestamp: number): string => {
  const value = Number(timestamp || 0);
  if (!value) return "--";
  const ms = value > 9999999999 ? value : value * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString();
};

const FatHubAppCard: React.FC<FatHubAppCardProps> = ({ item }) => {
  const i18n = useI18n();
  const title = item.appName || item.appId;
  const iconUrl = String(item.appIcon || "").trim();
  const [iconLoadFailed, setIconLoadFailed] = React.useState(false);

  React.useEffect(() => {
    setIconLoadFailed(false);
  }, [iconUrl]);

  const fallbackIconText = (title || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <div className={classnames(styles.card)} title={title}>
      <div className={styles.topRow}>
        <div className={styles.headLeft}>
          <div className={styles.iconWrap}>
            {iconUrl && !iconLoadFailed ? (
              <CacheImg
                className={styles.icon}
                imageUrl={iconUrl}
                alt={title}
                onError={() => setIconLoadFailed(true)}
              />
            ) : (
              <span className={styles.iconFallback}>{fallbackIconText}</span>
            )}
          </div>
          <div className={styles.titleWrap}>
            <div className={styles.title}>{title}</div>
            <LocalSourceTag
              catalogSource={item.catalogSource}
              extensionId={item.appId}
            />
            {/* {item.appSlug ? (
              <div className={styles.slug}>@{item.appSlug}</div>
            ) : null} */}
          </div>
        </div>
        <div className={styles.tags}>
          <Install item={item} />
        </div>
      </div>
      <div className={styles.desc}>{item.appDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.apps.version")}:{" "}
          {item.appVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.apps.updatedAt")}:{" "}
          {formatTs(item.appUpdatedAt)}
        </span>
      </div>
    </div>
  );
};

export default FatHubAppCard;

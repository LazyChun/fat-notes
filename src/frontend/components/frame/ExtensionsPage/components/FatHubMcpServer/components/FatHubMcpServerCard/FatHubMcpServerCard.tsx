import React from "react";
import styles from "./FatHubMcpServerCard.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { CacheImg } from "components";
import { Install } from "./components";
import LocalSourceTag from "../../../LocalSourceTag/LocalSourceTag";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

interface FatHubMcpServerItem {
  mcpServerId: string;
  catalogSource?: string;
  mcpServerName: string;
  mcpServerSlug: string;
  mcpServerDescription: string;
  mcpServerIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  mcpServerCategory: string;
  mcpServerStatus: string;
  mcpServerVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  mcpServerCreatedAt: number;
  mcpServerUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface FatHubMcpServerCardProps {
  item: FatHubMcpServerItem;
}

const formatTs = (timestamp: number): string => {
  const value = Number(timestamp || 0);
  if (!value) return "--";
  const ms = value > 9999999999 ? value : value * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString();
};

const FatHubMcpServerCard: React.FC<FatHubMcpServerCardProps> = ({ item }) => {
  const i18n = useI18n();
  const title = item.mcpServerName || item.mcpServerId;
  const iconUrl = String(item.mcpServerIcon || "").trim();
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
              extensionId={item.mcpServerId}
            />
          </div>
        </div>
        <div className={styles.tags}>
          <Install item={item} />
        </div>
      </div>
      <div className={styles.desc}>{item.mcpServerDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.mcpServers.version")}:{" "}
          {item.mcpServerVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.mcpServers.updatedAt")}:{" "}
          {formatTs(item.mcpServerUpdatedAt)}
        </span>
      </div>
    </div>
  );
};

export default FatHubMcpServerCard;

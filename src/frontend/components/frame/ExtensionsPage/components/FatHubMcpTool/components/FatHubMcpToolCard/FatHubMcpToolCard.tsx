import React from "react";
import styles from "./FatHubMcpToolCard.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { CacheImg } from "components";
import { Install } from "./components";
import LocalSourceTag from "../../../LocalSourceTag/LocalSourceTag";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

interface FatHubMcpToolItem {
  mcpToolId: string;
  catalogSource?: string;
  mcpToolName: string;
  mcpToolSlug: string;
  mcpToolDescription: string;
  mcpToolIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  mcpToolCategory: string;
  mcpToolStatus: string;
  mcpToolVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  mcpToolCreatedAt: number;
  mcpToolUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface FatHubMcpToolCardProps {
  item: FatHubMcpToolItem;
}

const formatTs = (timestamp: number): string => {
  const value = Number(timestamp || 0);
  if (!value) return "--";
  const ms = value > 9999999999 ? value : value * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString();
};

const FatHubMcpToolCard: React.FC<FatHubMcpToolCardProps> = ({ item }) => {
  const i18n = useI18n();
  const title = item.mcpToolName || item.mcpToolId;
  const iconUrl = String(item.mcpToolIcon || "").trim();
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
              extensionId={item.mcpToolId}
            />
          </div>
        </div>
        <div className={styles.tags}>
          <Install item={item} />
        </div>
      </div>
      <div className={styles.desc}>{item.mcpToolDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.mcpTools.version")}:{" "}
          {item.mcpToolVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.mcpTools.updatedAt")}:{" "}
          {formatTs(item.mcpToolUpdatedAt)}
        </span>
      </div>
    </div>
  );
};

export default FatHubMcpToolCard;

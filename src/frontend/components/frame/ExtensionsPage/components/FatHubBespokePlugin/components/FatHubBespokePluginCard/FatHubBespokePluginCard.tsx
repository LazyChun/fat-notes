import React from "react";
import styles from "./FatHubBespokePluginCard.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { CacheImg } from "components";
import { Install } from "./components";
import RepoPageLinks from "./components/RepoPageLinks/RepoPageLinks";
import LocalSourceTag from "../../../LocalSourceTag/LocalSourceTag";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

interface FatHubBespokePluginItem {
  bespokePluginId: string;
  catalogSource?: string;
  bespokePluginName: string;
  bespokePluginSlug: string;
  bespokePluginDescription: string;
  bespokePluginIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  bespokePluginCategory: string;
  bespokePluginStatus: string;
  bespokePluginVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  bespokePluginCreatedAt: number;
  bespokePluginUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
  githubUrl?: string;
  giteeUrl?: string;
}

interface FatHubBespokePluginCardProps {
  item: FatHubBespokePluginItem;
}

const formatTs = (timestamp: number): string => {
  const value = Number(timestamp || 0);
  if (!value) return "--";
  const ms = value > 9999999999 ? value : value * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString();
};

const FatHubBespokePluginCard: React.FC<FatHubBespokePluginCardProps> = ({
  item,
}) => {
  const i18n = useI18n();
  const title = item.bespokePluginName || item.bespokePluginId;
  const iconUrl = String(item.bespokePluginIcon || "").trim();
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
              extensionId={item.bespokePluginId}
            />
          </div>
        </div>
        <div className={styles.tags}>
          <Install item={item} />
        </div>
      </div>
      <div className={styles.desc}>{item.bespokePluginDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
        <RepoPageLinks
          className={styles.repoSlot}
          githubUrl={item.githubUrl}
          giteeUrl={item.giteeUrl}
        />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.bespokePlugins.version")}:{" "}
          {item.bespokePluginVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.bespokePlugins.updatedAt")}:{" "}
          {formatTs(item.bespokePluginUpdatedAt)}
        </span>
      </div>
    </div>
  );
};

export default FatHubBespokePluginCard;

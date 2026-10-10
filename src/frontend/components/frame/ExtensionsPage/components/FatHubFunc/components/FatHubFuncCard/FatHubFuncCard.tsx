import React from "react";
import styles from "./FatHubFuncCard.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { CacheImg } from "components";
import { Install } from "./components";
import LocalSourceTag from "../../../LocalSourceTag/LocalSourceTag";
import CatalogBadges from "../../../CatalogBadges/CatalogBadges";

interface FatHubFuncItem {
  funcId: string;
  catalogSource?: string;
  funcName: string;
  funcSlug: string;
  funcDescription: string;
  funcIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  funcCategory: string;
  funcStatus: string;
  funcVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  funcCreatedAt: number;
  funcUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface FatHubFuncCardProps {
  item: FatHubFuncItem;
}

const formatTs = (timestamp: number): string => {
  const value = Number(timestamp || 0);
  if (!value) return "--";
  const ms = value > 9999999999 ? value : value * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString();
};

const FatHubFuncCard: React.FC<FatHubFuncCardProps> = ({ item }) => {
  const i18n = useI18n();
  const title = item.funcName || item.funcId;
  const iconUrl = String(item.funcIcon || "").trim();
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
              extensionId={item.funcId}
            />
          </div>
        </div>
        <div className={styles.tags}>
          <Install item={item} />
        </div>
      </div>
      <div className={styles.desc}>{item.funcDescription || "--"}</div>
      <div className={styles.badges}>
        <CatalogBadges tags={item.tags} securityLevel={item.securityLevel} />
      </div>
      <div className={styles.bottomRow}>
        <span>
          {i18n.text("extensions.fatHub.funcs.version")}:{" "}
          {item.funcVersion || item.version || "--"}
        </span>
        <span>
          {i18n.text("extensions.fatHub.funcs.updatedAt")}:{" "}
          {formatTs(item.funcUpdatedAt)}
        </span>
      </div>
    </div>
  );
};

export default FatHubFuncCard;

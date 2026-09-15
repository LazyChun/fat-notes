import React, { useEffect, useMemo, useRef } from "react";
import styles from "./AssetInfo.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import dayjs from "dayjs";
import { byte } from "utils";
import { AssetThumbnail } from "../";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchSystemDataConf } from "reducers/settings/systemDataSlice";
import { Tag } from "antd";
import { FatTag } from "components";

export type AssetInfoPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

interface AssetInfoProps {
  asset: Asset.Item | null;
  position?: AssetInfoPosition;
  onClose?: () => void;
}

const AssetInfo: React.FC<AssetInfoProps> = ({ asset, position, onClose }) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const {
    tags: systemTags,
    didLoad,
    loading,
  } = useAppSelector((s) => s.systemData);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (didLoad) return;
    if (loading) return;
    if (systemTags.length > 0) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchSystemDataConf());
  }, [didLoad, dispatch, loading, systemTags.length]);

  const tagsMap = useMemo(() => {
    const map = new Map<string, any>();
    systemTags.forEach((t) => map.set(t.id, t));
    return map;
  }, [systemTags]);

  if (!asset) {
    return null;
  }

  const {
    file_path,
    file_type,
    file_name,
    file_size,
    created_at,
    description,
    tags,
  } = asset;

  const positionClass = position ? styles[position] : undefined;

  return (
    <div className={classnames(styles.container, positionClass)}>
      {onClose && (
        <button
          className={styles.closeButton}
          onClick={onClose}
          aria-label={i18n.text("common.asset.detail.hide")}
        >
          ×
        </button>
      )}
      <div className={styles.header}>
        <div className={styles.thumbnailWrapper}>
          <AssetThumbnail filePath={file_path} fileType={file_type} size={80} />
        </div>
        <div className={styles.title} title={file_name}>
          {file_name}
        </div>
      </div>

      <div className={styles.details}>
        <div className={styles.detailItem}>
          <span className={styles.label}>{i18n.text("common.type")}:</span>
          <span className={styles.value}>{file_type}</span>
        </div>

        {file_type !== "folder" && (
          <div className={styles.detailItem}>
            <span className={styles.label}>{i18n.text("common.size")}:</span>
            <span className={styles.value}>
              {byte?.formatBytes ? byte.formatBytes(file_size) : file_size}
            </span>
          </div>
        )}

        <div className={styles.detailItem}>
          <span className={styles.label}>{i18n.text("common.time")}:</span>
          <span className={styles.value}>
            {created_at > 0
              ? dayjs(created_at * 1000).format("YYYY-MM-DD HH:mm:ss")
              : "-"}
          </span>
        </div>

        {description && (
          <div className={styles.detailItem}>
            <span className={styles.label}>
              {i18n.text("common.description")}:
            </span>
            <span className={styles.value} title={description}>
              {description}
            </span>
          </div>
        )}

        {tags && tags.length > 0 && (
          <div className={styles.detailItem}>
            <span className={styles.label}>{i18n.text("common.tags")}:</span>
            <div className={styles.tagsContainer}>
              {tags.map((tagId) => {
                const tag = tagsMap.get(tagId);
                if (tag) {
                  return (
                    <span key={tagId} style={{ display: "inline-flex" }}>
                      <FatTag tagItem={tag} tagProps={{ closable: false }} />
                    </span>
                  );
                }
                return (
                  <Tag key={tagId} closable={false}>
                    {tagId}
                  </Tag>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssetInfo;

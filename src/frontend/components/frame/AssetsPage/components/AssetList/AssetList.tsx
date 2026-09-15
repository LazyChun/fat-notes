import React from "react";
import styles from "./AssetList.less";
import { useI18n } from "hooks";
import AssetListItem from "../AssetListItem/AssetListItem";

interface AssetListProps {
  assets: Asset.Item[];
  keyword?: string;
  onRefresh?: () => void;
  onNavigate?: (path: string) => void;
  autoShowDetail?: boolean;
  activeAssetGuid?: string | null;
  onHoverAsset?: (asset: Asset.Item | null, rect?: DOMRect) => void;
  onAssetInfoClick?: (asset: Asset.Item, rect: DOMRect) => void;
}

const AssetList = (props: AssetListProps) => {
  const {
    assets,
    keyword,
    onRefresh,
    onNavigate,
    autoShowDetail,
    activeAssetGuid,
    onHoverAsset,
    onAssetInfoClick,
  } = props;
  const i18n = useI18n();

  return (
    <div className={styles.listContainer}>
      <div className={styles.listHeader}>
        <div className={styles.colName}>{i18n.text("common.name")}</div>
        <div className={styles.colSize}>{i18n.text("common.size")}</div>
        <div className={styles.colType}>{i18n.text("common.type")}</div>
        <div className={styles.colDate}>{i18n.text("common.time")}</div>
      </div>
      <div className={styles.listBody}>
        {assets.map((asset) => (
          <AssetListItem
            key={asset.guid}
            guid={asset.guid}
            filePath={asset.file_path}
            fileType={asset.file_type}
            fileName={asset.file_name}
            fileSize={asset.file_size}
            createdAt={asset.created_at}
            description={asset.description}
            tags={asset.tags}
            keyword={keyword}
            onRefresh={onRefresh}
            onNavigate={onNavigate}
            asset={asset}
            autoShowDetail={autoShowDetail}
            isActive={activeAssetGuid === asset.guid}
            onHoverAsset={onHoverAsset}
            onAssetInfoClick={onAssetInfoClick}
          />
        ))}
      </div>
    </div>
  );
};

export default AssetList;

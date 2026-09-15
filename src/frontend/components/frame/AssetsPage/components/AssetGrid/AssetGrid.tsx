import React from "react";
import styles from "./AssetGrid.less";
import AssetGridItem from "../AssetGridItem/AssetGridItem";

interface AssetGridProps {
  assets: Asset.Item[];
  keyword?: string;
  onRefresh?: () => void;
  onNavigate?: (path: string) => void;
  autoShowDetail?: boolean;
  activeAssetGuid?: string | null;
  onHoverAsset?: (asset: Asset.Item | null, rect?: DOMRect) => void;
  onAssetInfoClick?: (asset: Asset.Item, rect: DOMRect) => void;
}

const AssetGrid = (props: AssetGridProps) => {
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

  return (
    <div className={styles.gridContainer}>
      {assets.map((asset) => (
        <AssetGridItem
          key={asset.guid}
          guid={asset.guid}
          filePath={asset.file_path}
          fileType={asset.file_type}
          fileName={asset.file_name}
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
  );
};

export default AssetGrid;

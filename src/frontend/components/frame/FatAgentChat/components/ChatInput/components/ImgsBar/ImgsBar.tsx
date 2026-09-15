import React from "react";
import { Image } from "antd";
import styles from "./ImgsBar.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { removePendingImage } from "reducers/agent/agentSlice";
import { Icon } from "components";
import { IconType } from "enums";
import { getServerBase } from "@/utils/serverInfo";

interface ImgsBarProps {}

const ImgsBar = (_props: ImgsBarProps) => {
  const dispatch = useAppDispatch();
  const pendingImages = useAppSelector((state) => state.agent.pendingImages);

  const handleRemoveImage = (cacheKey: string) => {
    dispatch(removePendingImage(cacheKey));
  };

  const getImageUrl = (cacheKey: string, ext: string) => {
    return `${getServerBase()}/app/cache/readCacheImageByKey?cacheKey=${cacheKey}&ext=${encodeURIComponent(ext)}`;
  };

  if (pendingImages.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      {pendingImages.map((img) => (
        <div key={img.cacheKey} className={styles.imageWrapper}>
          <Image
            src={getImageUrl(img.cacheKey, img.ext)}
            className={styles.image}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            preview={{
              mask: null,
            }}
          />
          <button
            className={styles.removeBtn}
            onClick={() => handleRemoveImage(img.cacheKey)}
          >
            <Icon type={IconType.CLOSE} size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};

export default ImgsBar;

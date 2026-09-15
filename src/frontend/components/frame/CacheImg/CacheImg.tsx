import React, { useEffect, useMemo, useState } from "react";
import { getServerBase } from "@/utils/serverInfo";

interface CacheImgProps extends Omit<
  React.ImgHTMLAttributes<HTMLImageElement>,
  "src"
> {
  imageUrl?: string;
  fallBackText?: string;
}

const CacheImg: React.FC<CacheImgProps> = ({
  imageUrl,
  fallBackText,
  onError,
  ...imgProps
}) => {
  const [isLoadFailed, setIsLoadFailed] = useState(false);
  const normalized = (imageUrl || "").trim();

  const src = useMemo(() => {
    if (!normalized) {
      return "";
    }

    if (normalized.startsWith("cache://")) {
      const path = normalized.slice("cache://".length);
      const dotIndex = path.lastIndexOf(".");
      if (dotIndex > 0) {
        const cacheKey = path.slice(0, dotIndex);
        const ext = path.slice(dotIndex);
        return `${getServerBase()}/app/cache/readCacheImageByKey?cacheKey=${cacheKey}&ext=${encodeURIComponent(ext)}`;
      }
    }

    return `${getServerBase()}/app/cache/readCacheImage?imageUrl=${encodeURIComponent(normalized)}`;
  }, [normalized]);

  useEffect(() => {
    setIsLoadFailed(false);
  }, [src]);

  const handleError = (
    event: React.SyntheticEvent<HTMLImageElement, Event>,
  ) => {
    setIsLoadFailed(true);
    onError?.(event);
  };

  if (!src || isLoadFailed) {
    return <div>{fallBackText || imgProps.alt || ""}</div>;
  }

  return <img {...imgProps} src={src} onError={handleError} />;
};

export default CacheImg;

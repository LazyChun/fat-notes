import React, { useRef, useCallback, useState } from "react";
import { Image, Modal } from "antd";
import styles from "./AssetThumbnail.less";
import { Icon } from "components";
import { IconType } from "enums";
import { getServerBase } from "@/utils/serverInfo";

interface AssetThumbnailProps {
  filePath: string;
  fileType: string;
  size?: number;
}

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "bmp",
  "webp",
  "svg",
  "ico",
  "avif",
]);

const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "mov",
  "avi",
  "mkv",
  "webm",
  "m4v",
  "flv",
  "wmv",
  "mpeg",
  "mpg",
]);

const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "flac",
  "aac",
  "m4a",
  "wma",
  "aiff",
  "alac",
]);

const getFileExtension = (filePath: string) => {
  const match = filePath.match(/\.([^.\\/]+)$/);
  return match?.[1]?.toLowerCase() || "";
};

const resolveFileType = (fileType: string, filePath: string) => {
  const normalizedType = fileType?.trim().toLowerCase();

  if (
    normalizedType &&
    normalizedType !== "unknown" &&
    normalizedType !== "unknow"
  ) {
    if (
      normalizedType.startsWith("image/") ||
      normalizedType.startsWith("video/") ||
      normalizedType.startsWith("audio/")
    ) {
      return normalizedType;
    }
    if (IMAGE_EXTENSIONS.has(normalizedType)) {
      return `image/${normalizedType}`;
    }
    if (VIDEO_EXTENSIONS.has(normalizedType)) {
      return `video/${normalizedType}`;
    }
    if (AUDIO_EXTENSIONS.has(normalizedType)) {
      return `audio/${normalizedType}`;
    }
  }

  const extension = getFileExtension(filePath);
  if (IMAGE_EXTENSIONS.has(extension)) {
    return `image/${extension}`;
  }
  if (VIDEO_EXTENSIONS.has(extension)) {
    return `video/${extension}`;
  }
  if (AUDIO_EXTENSIONS.has(extension)) {
    return `audio/${extension}`;
  }

  return normalizedType;
};

const getAssetPreviewUrl = (filePath: string) =>
  `${getServerBase()}/app/asset/preview?filePath=${encodeURIComponent(
    filePath,
  )}`;

const AssetThumbnail = (props: AssetThumbnailProps) => {
  const { filePath, fileType, size } = props;
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isVideoPreviewVisible, setIsVideoPreviewVisible] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const resolvedFileType = resolveFileType(fileType, filePath);
  const previewUrl = getAssetPreviewUrl(filePath);

  const handleVideoLoaded = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0.1;
    }
  }, []);

  const toggleAudioPlay = useCallback(() => {
    if (audioRef.current) {
      if (isAudioPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
    }
  }, [isAudioPlaying]);

  const handleAudioPlay = useCallback(() => {
    setIsAudioPlaying(true);
  }, []);

  const handleAudioPause = useCallback(() => {
    setIsAudioPlaying(false);
  }, []);

  const isImage = resolvedFileType?.startsWith("image/");
  const isVideo = resolvedFileType?.startsWith("video/");
  const isAudio = resolvedFileType?.startsWith("audio/");

  if (fileType === "folder") {
    return (
      <div
        className={styles.fallback}
        style={size ? { width: size, height: size } : undefined}
      >
        <Icon
          type={IconType.FOLDER_OPEN}
          size={size ? Math.floor(size * 0.5) : 48}
        />
      </div>
    );
  }

  if (isImage) {
    return (
      <div
        className={styles.imageWrapper}
        style={size ? { width: size, height: size } : undefined}
      >
        <Image
          src={previewUrl}
          alt=""
          className={styles.thumbnail}
          preview={{ mask: null }}
        />
      </div>
    );
  }

  if (isVideo) {
    return (
      <>
        <div
          className={styles.videoWrapper}
          style={size ? { width: size, height: size } : undefined}
          onClick={(e) => {
            e.stopPropagation();
            setIsVideoPreviewVisible(true);
          }}
        >
          <video
            ref={videoRef}
            src={previewUrl}
            className={styles.thumbnail}
            preload="metadata"
            onLoadedData={handleVideoLoaded}
            muted
          />
        </div>
        <Modal
          open={isVideoPreviewVisible}
          footer={null}
          onCancel={(e) => {
            e.stopPropagation();
            setIsVideoPreviewVisible(false);
          }}
          destroyOnHidden
          width={800}
          centered
          styles={{ body: { padding: 0 } }}
        >
          <video
            src={previewUrl}
            controls
            autoPlay
            style={{ width: "100%", maxHeight: "80vh", display: "block" }}
          />
        </Modal>
      </>
    );
  }

  if (isAudio) {
    return (
      <>
        <div
          className={styles.audioWrapper}
          style={size ? { width: size, height: size } : undefined}
          onClick={(e) => {
            e.stopPropagation();
            toggleAudioPlay();
          }}
        >
          <Icon
            type={isAudioPlaying ? IconType.STOP : IconType.PLAY_CIRCLE}
            size={size ? Math.floor(size * 0.5) : 48}
          />
        </div>
        <audio
          ref={audioRef}
          src={previewUrl}
          onPlay={handleAudioPlay}
          onPause={handleAudioPause}
          controls
          style={{ display: "none", width: "100%" }}
        />
      </>
    );
  }

  return (
    <div
      className={styles.fallback}
      style={size ? { width: size, height: size } : undefined}
    >
      <Icon
        type={IconType.FILE_MEDIA}
        size={size ? Math.floor(size * 0.5) : 48}
      />
    </div>
  );
};

export default AssetThumbnail;

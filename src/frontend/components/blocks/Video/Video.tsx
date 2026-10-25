import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CaretRightFilled,
  FullscreenExitOutlined,
  FullscreenOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import { BlockFrame } from "../";
import {
  buildEmbedSrc,
  parseVideoEmbed,
  resolveVideoSrc,
} from "@/utils/videoCard";
import styles from "./Video.less";

interface VideoProps {
  item: Block.Item;
  inConfig?: boolean;
}

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

const fitOf = (fit?: BlockOptions.VideoFit): BlockOptions.VideoFit => {
  if (fit === "cover" || fit === "fill") {
    return fit;
  }
  return "contain";
};

const currentFullscreen = () => {
  const doc = document as FullscreenDocument;
  return document.fullscreenElement || doc.webkitFullscreenElement || null;
};

const VideoCard = (props: VideoProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const conf = item.options?.video;
  const src = resolveVideoSrc(conf);
  const fit = fitOf(conf?.fit);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const label = conf?.fileName || conf?.url || i18n.text("block.name.video");

  const embedSrc = useMemo(() => {
    if (conf?.cacheKey) {
      return "";
    }
    const embed = parseVideoEmbed(conf?.url);
    if (!embed) {
      return "";
    }
    return buildEmbedSrc(embed, {
      autoplay: !inConfig && !!conf?.autoplay,
      loop: !!conf?.loop,
      muted: !!conf?.muted,
    });
  }, [
    conf?.autoplay,
    conf?.cacheKey,
    conf?.loop,
    conf?.muted,
    conf?.url,
    inConfig,
  ]);

  useEffect(() => {
    setFailed(false);
    setPlaying(false);
  }, [src, embedSrc]);

  useEffect(() => {
    const sync = () => {
      const current = currentFullscreen();
      const stage = stageRef.current;
      setFullscreen(!!current && !!stage && (current === stage || stage.contains(current)));
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  useEffect(() => {
    const node = videoRef.current;
    if (!node || inConfig || !conf?.autoplay || !src) {
      return;
    }
    const pending = node.play();
    if (pending) {
      pending.catch((): void => undefined);
    }
  }, [conf?.autoplay, inConfig, src]);

  const toggleFullscreen = async () => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const doc = document as FullscreenDocument;
    try {
      if (currentFullscreen()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else {
          doc.webkitExitFullscreen?.();
        }
        return;
      }
      const target = stage as FullscreenElement;
      if (stage.requestFullscreen) {
        await stage.requestFullscreen();
        return;
      }
      if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
        return;
      }
      const video = videoRef.current as
        | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
        | null;
      video?.webkitEnterFullscreen?.();
    } catch (error) {
      console.error(error);
    }
  };

  const hasSource = !!src || !!embedSrc;

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={styles.container}>
        {!hasSource ? (
          <div className={styles.empty}>
            <VideoCameraOutlined className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>
              {i18n.text("block.video.empty")}
            </div>
            <div className={styles.emptyHint}>
              {i18n.text("block.video.empty.hint")}
            </div>
          </div>
        ) : (
          <div ref={stageRef} className={styles.stage}>
            {embedSrc ? (
              <iframe
                className={styles.frame}
                src={embedSrc}
                title={label}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <video
                ref={videoRef}
                className={styles.video}
                src={src}
                controls
                playsInline
                preload="metadata"
                loop={!!conf?.loop}
                muted={!!conf?.muted}
                aria-label={label}
                style={{ objectFit: fit }}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onLoadedData={() => setFailed(false)}
                onError={() => setFailed(true)}
              />
            )}
            {!embedSrc && !playing && !failed ? (
              <button
                type="button"
                className={styles.playBtn}
                title={i18n.text("block.video.play")}
                aria-label={i18n.text("block.video.play")}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  const pending = videoRef.current?.play();
                  if (pending) {
                    pending.catch(() => setFailed(true));
                  }
                }}
              >
                <CaretRightFilled />
              </button>
            ) : null}
            <button
              type="button"
              className={styles.fullBtn}
              title={
                fullscreen
                  ? i18n.text("block.video.exitFullscreen")
                  : i18n.text("block.video.fullscreen")
              }
              aria-label={
                fullscreen
                  ? i18n.text("block.video.exitFullscreen")
                  : i18n.text("block.video.fullscreen")
              }
              onMouseDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                void toggleFullscreen();
              }}
            >
              {fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
            </button>
            {failed ? (
              <div className={styles.loadFailed}>
                {i18n.text("block.video.loadFailed")}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </BlockFrame>
  );
};

export default VideoCard;

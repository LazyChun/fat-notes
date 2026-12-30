import React, { useEffect, useRef } from "react";
import { notification } from "antd";
import { useI18n } from "hooks";
import requests from "@/utils/requests";

const NOTIFY_KEY = "fat-notes-ffmpeg-prepare";

type FfmpegPrepareState =
  | "idle"
  | "resolving"
  | "downloading"
  | "extracting"
  | "ready"
  | "error";

interface FfmpegPrepareStatus {
  state: FfmpegPrepareState;
  progress: number;
  error: string;
  ready: boolean;
}

const BUSY_STATES: FfmpegPrepareState[] = [
  "idle",
  "resolving",
  "downloading",
  "extracting",
];

// 启动后后台准备 ffmpeg：只提示下载/解压/失败，已就绪时不打扰
const FfmpegNotifier = (): React.ReactElement | null => {
  const i18n = useI18n();
  const statusRef = useRef<FfmpegPrepareStatus>({
    state: "idle",
    progress: 0,
    error: "",
    ready: false,
  });
  const sawBusyRef = useRef(false);
  const stoppedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    const applyStatus = (next: FfmpegPrepareStatus) => {
      const prev = statusRef.current;
      statusRef.current = next;

      if (next.state === "downloading" || next.state === "extracting") {
        sawBusyRef.current = true;
        const progress = next.progress || 0;
        notification.info({
          key: NOTIFY_KEY,
          title: i18n.text("common.ffmpeg.preparing"),
          description:
            next.state === "extracting"
              ? i18n.text("common.ffmpeg.extracting")
              : progress > 0
                ? i18n.text("common.ffmpeg.downloading.progress", { progress })
                : i18n.text("common.ffmpeg.downloading"),
          duration: false,
        });
        return;
      }

      if (next.state === "ready") {
        if (sawBusyRef.current && prev.state !== "ready") {
          notification.success({
            key: NOTIFY_KEY,
            title: i18n.text("common.ffmpeg.ready"),
            duration: 3,
          });
        } else {
          notification.destroy(NOTIFY_KEY);
        }
        stoppedRef.current = true;
        return;
      }

      if (next.state === "error") {
        notification.error({
          key: NOTIFY_KEY,
          title: i18n.text("common.ffmpeg.error"),
          description: i18n.text("common.ffmpeg.error.desc"),
          duration: 6,
        });
        stoppedRef.current = true;
      }
    };

    const poll = async () => {
      if (cancelled || stoppedRef.current) return;
      try {
        const resp = await requests.get<FfmpegPrepareStatus>(
          "/app/system/ffmpeg/status",
        );
        if (!cancelled && resp?.isOk && resp.data) {
          applyStatus({
            state: resp.data.state || "idle",
            progress: Number(resp.data.progress) || 0,
            error: String(resp.data.error || ""),
            ready: !!resp.data.ready,
          });
        }
      } catch (e) {}
      if (cancelled || stoppedRef.current) return;
      const busy = BUSY_STATES.includes(statusRef.current.state);
      timer = window.setTimeout(poll, busy ? 800 : 4000);
    };

    poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [i18n]);

  return null;
};

export default FfmpegNotifier;

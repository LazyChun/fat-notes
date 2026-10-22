import React, { useEffect, useRef } from "react";
import { Button, notification } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  ackUpdateNotice,
  fetchUpdateStatus,
  restartToApplyUpdate,
} from "reducers/frame/updateSlice";

const NOTIFY_KEY = "fat-notes-check-update";

const errorDescription = (
  message: string,
  text: I18nFn["text"],
): string => {
  if (message === "download_failed") {
    return text("common.update.error.download");
  }
  if (message === "no_local_version") {
    return text("common.update.error.noLocal");
  }
  if (message === "no_remote_version") {
    return text("common.update.error.noRemote");
  }
  if (!message || message === "check_failed") {
    return text("common.update.error.unknown");
  }
  return message;
};

// 对齐 VS Code：检查、下载、可重启时用同一条通知往下接
const UpdateNotifier = (): React.ReactElement | null => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const update = useAppSelector((state) => state.appUpdate);
  const seen = useRef({
    state: update.state,
    progress: update.progress,
    version: update.version,
    message: update.message,
  });

  useEffect(() => {
    dispatch(fetchUpdateStatus());
  }, [dispatch]);

  useEffect(() => {
    const ms =
      update.state === "checking" || update.state === "downloading"
        ? 800
        : 8000;
    const timer = window.setInterval(() => {
      dispatch(fetchUpdateStatus());
    }, ms);
    return () => window.clearInterval(timer);
  }, [dispatch, update.state]);

  useEffect(() => {
    const prev = seen.current;
    seen.current = {
      state: update.state,
      progress: update.progress,
      version: update.version,
      message: update.message,
    };

    if (update.state === "checking") {
      if (prev.state === "checking") return;
      notification.info({
        key: NOTIFY_KEY,
        title: i18n.text("common.update.checking"),
        duration: false,
      });
      return;
    }

    if (update.state === "downloading") {
      if (
        prev.state === "downloading" &&
        prev.progress === update.progress &&
        prev.version === update.version
      ) {
        return;
      }
      const version = update.version;
      const progress = update.progress;
      const description = version
        ? progress > 0
          ? i18n.text("common.update.downloading.progress", {
              version,
              progress,
            })
          : i18n.text("common.update.downloading", { version })
        : i18n.text("common.update.downloading.plain");
      notification.info({
        key: NOTIFY_KEY,
        title: i18n.text("common.header.menu.downloadingUpdate"),
        description,
        duration: false,
      });
      return;
    }

    if (update.state === "ready") {
      if (prev.state === "ready" && prev.version === update.version) return;
      const version = update.version || "";
      if (update.canInstall) {
        notification.info({
          key: NOTIFY_KEY,
          title: i18n.text("common.update.ready.title"),
          description: i18n.text("common.update.ready.desc", { version }),
          duration: false,
          actions: (
            <Button
              type="primary"
              size="small"
              onClick={() => {
                notification.destroy(NOTIFY_KEY);
                dispatch(restartToApplyUpdate());
              }}
            >
              {i18n.text("common.header.menu.restartToUpdate")}
            </Button>
          ),
        });
        return;
      }
      notification.info({
        key: NOTIFY_KEY,
        title: i18n.text("common.update.ready.title"),
        description: i18n.text("common.update.ready.dev", { version }),
        duration: 6,
      });
      return;
    }

    if (update.userInitiated && update.state === "uptodate") {
      notification.success({
        key: NOTIFY_KEY,
        title: i18n.text("common.update.uptodate"),
        duration: 4,
      });
      dispatch(ackUpdateNotice());
      return;
    }

    if (update.userInitiated && update.state === "error") {
      if (prev.state === "error" && prev.message === update.message) return;
      notification.error({
        key: NOTIFY_KEY,
        title: i18n.text("common.update.error"),
        description: errorDescription(update.message, i18n.text),
        duration: 6,
      });
      dispatch(ackUpdateNotice());
    }
  }, [dispatch, i18n, update]);

  return null;
};

export default UpdateNotifier;

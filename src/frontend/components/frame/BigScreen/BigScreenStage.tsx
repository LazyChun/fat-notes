import React, { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { BlocksBoard } from "components";
import { TimeContext } from "contexts";
import { useI18n, useTime } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { syncWinStatus } from "reducers/frame/frameSlice";
import { exitBigScreen, setBigScreenIndex } from "reducers/settings/settingsSlice";
import { getWindowUid } from "@/utils/windowUid";
import { WinStatus } from "enums";
import { selectActiveBoardId } from "./activeBoard";
import styles from "./BigScreenStage.less";

// 铺满屏幕的接口在界面进程上。开发时这个进程不热更新，旧进程会 404，这时退回已有的最大化接口
const requestWindow = async (path: string) => {
  try {
    await $.get(path);
    return true;
  } catch {
    return false;
  }
};

// 大屏：当前仪表或轮播铺满窗口，按 Esc 退出
const BigScreenStage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const mode = useAppSelector((state) => state.settings.bigScreenMode);
  const carouselId = useAppSelector(
    (state) => state.settings.bigScreenCarouselId,
  );
  const index = useAppSelector((state) => state.settings.bigScreenIndex);
  const carousels = useAppSelector(
    (state) => state.settings.bigScreen.carousels,
  );
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const catalogsLoading = useAppSelector((state) => state.book.catalogsLoading);
  const activeBoardId = useAppSelector(selectActiveBoardId);
  const winStatus = useAppSelector((state) => state.frame.winStatus);
  const winStatusRef = useRef(winStatus);
  winStatusRef.current = winStatus;
  const { startTime, endTime, relativeTime, refreshTime, onUpdateTime } =
    useTime({});
  const [hintOn, setHintOn] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  const playlist = useMemo(() => {
    if (mode === "preview") {
      return activeBoardId ? [activeBoardId] : [];
    }
    const carousel = carousels.find((item) => item.id === carouselId);
    const known = new Set(
      pageInfos.map((item) => item.id).filter((id) => id && id !== "new"),
    );
    return (carousel?.fileIds || []).filter(
      (id) => catalogsLoading || known.has(id),
    );
  }, [activeBoardId, carouselId, carousels, catalogsLoading, mode, pageInfos]);

  const interval = useMemo(() => {
    const carousel = carousels.find((item) => item.id === carouselId);
    const value = Number(carousel?.interval || 10);
    return value >= 1 ? value : 10;
  }, [carouselId, carousels]);

  const safeIndex =
    playlist.length > 0 ? Math.min(index, playlist.length - 1) : 0;
  const boardId = playlist[safeIndex] || "";

  const panel = useMemo<WorkFrameState.SplitPanel>(
    () => ({
      id: "big-screen-panel",
      activeTabId: "big-screen-tab",
      widthRatio: 100,
      tabs: [{ id: "big-screen-tab", boardId }],
    }),
    [boardId],
  );

  const revealHint = () => {
    setHintOn(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setHintOn(false);
    }, 2200);
  };

  useEffect(() => {
    revealHint();
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let usedFallback = false;
    const uid = getWindowUid();
    const wasMaximized = winStatusRef.current === WinStatus.Max;
    const enter = async () => {
      const entered = await requestWindow(`/enterBigScreen/${uid}`);
      if (cancelled) {
        await requestWindow(`/exitBigScreen/${uid}`);
        return;
      }
      if (!entered) {
        usedFallback = true;
        if (!wasMaximized) {
          await requestWindow(`/maximizeWindow/${uid}`);
        }
      }
    };
    enter();
    return () => {
      cancelled = true;
      void (async () => {
        const exited = await requestWindow(`/exitBigScreen/${uid}`);
        if (!exited && usedFallback && !wasMaximized) {
          await requestWindow(`/restore/${uid}`);
        }
        dispatch(syncWinStatus());
      })();
    };
  }, [dispatch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      dispatch(exitBigScreen());
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dispatch]);

  useEffect(() => {
    if (playlist.length > 0 && index >= playlist.length) {
      dispatch(setBigScreenIndex(0));
    }
  }, [dispatch, index, playlist.length]);

  useEffect(() => {
    if (mode !== "carousel" || playlist.length < 2) {
      return;
    }
    const timer = window.setTimeout(() => {
      dispatch(setBigScreenIndex((safeIndex + 1) % playlist.length));
    }, interval * 1000);
    return () => window.clearTimeout(timer);
  }, [dispatch, interval, mode, playlist.length, safeIndex]);

  return (
    <TimeContext.Provider
      value={{ startTime, endTime, relativeTime, refreshTime, onUpdateTime }}
    >
      <div className={styles.stage} onMouseMove={revealHint}>
        {boardId ? (
          <div className={styles.board}>
            <BlocksBoard key={boardId} panel={panel} forcePreview />
          </div>
        ) : (
          <div className={styles.empty}>
            {i18n.text("settings.basic.bigScreen.empty")}
          </div>
        )}
        <div className={classNames(styles.hint, { [styles.hintOn]: hintOn })}>
          {i18n.text("settings.basic.bigScreen.exitHint")}
        </div>
      </div>
    </TimeContext.Provider>
  );
};

export default BigScreenStage;

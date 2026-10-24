import React, { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { BlocksBoard } from "components";
import { TimeContext } from "contexts";
import { useI18n, useTime } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { syncWinStatus } from "reducers/frame/frameSlice";
import { exitBigScreen, setBigScreenIndex } from "reducers/settings/settingsSlice";
import { getWindowUid } from "@/utils/windowUid";
import { selectActiveBoardId } from "./activeBoard";
import styles from "./BigScreenStage.less";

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
    const uid = getWindowUid();
    const enter = async () => {
      try {
        await $.get(`/enterBigScreen/${uid}`);
      } catch (error) {
        console.error(error);
      }
      if (cancelled) {
        try {
          await $.get(`/exitBigScreen/${uid}`);
        } catch (error) {
          console.error(error);
        }
      }
    };
    enter();
    return () => {
      cancelled = true;
      $.get(`/exitBigScreen/${uid}`)
        .catch((error) => {
          console.error(error);
        })
        .finally(() => {
          dispatch(syncWinStatus());
        });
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

import React from "react";
import styles from "./CustomApp.less";

import classnames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { ActionsModal, BlockConfig, BlocksBoard } from "components";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  onSetAddBlockContext,
  onShowAdd,
} from "reducers/block/blockEditSlice";
import { onEditBoard, onSaveBoard } from "reducers/board/boardSlice";
import { useTime } from "hooks";
import { TimeContext } from "contexts";
import { CustomAppHeader } from "./components";

interface PluginDetail {
  id: string;
  name?: string;
  description?: string | null;
  icon?: string | null;
  version?: string;
  entry?: string;
  createTime?: string;
  lastUpdatedTime?: string;
}

const CustomApp: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const inEditTabs = useAppSelector((state) => state.board.inEditTabs);
  const draggingBlockId = useAppSelector(
    (state) => state.board.draggingBlockId,
  );

  const pluginId = useMemo(() => {
    const key = String(activeCatalogKey || "");
    const prefix = "customPlugins.";
    if (!key.startsWith(prefix)) return "";
    return key.slice(prefix.length);
  }, [activeCatalogKey]);

  const boardId = useMemo(() => {
    if (!pluginId) return "";
    return `plugin:${pluginId}:main`;
  }, [pluginId]);

  const board = useAppSelector((state) =>
    state.board.boards.find((b) => b.id === boardId),
  );
  const boardKey = useMemo(() => {
    if (!board) return "";
    return $.toKey(board);
  }, [board]);
  const savedBoardKeyRef = useRef<string>("");
  const savingRef = useRef<boolean>(false);
  const lastBoardIdRef = useRef<string>("");

  useEffect(() => {
    if (!boardId) return;
    if (lastBoardIdRef.current !== boardId) {
      lastBoardIdRef.current = boardId;
      savedBoardKeyRef.current = board ? $.toKey(board) : "";
      return;
    }
    if (!savedBoardKeyRef.current && board) {
      savedBoardKeyRef.current = $.toKey(board);
    }
  }, [boardId, board]);

  const panel = useMemo<WorkFrameState.SplitPanel>(() => {
    const tabId = `pluginTab_${pluginId || "unknown"}`;
    return {
      id: `pluginPanel_${pluginId || "unknown"}`,
      activeTabId: tabId,
      widthRatio: 100,
      tabs: [
        {
          id: tabId,
          boardId,
          preview: false,
        },
      ],
    };
  }, [pluginId, boardId]);

  const { startTime, endTime, relativeTime, refreshTime, onUpdateTime } =
    useTime({});

  const [detail, setDetail] = useState<PluginDetail | null>(null);
  useEffect(() => {
    if (!pluginId) {
      setDetail(null);
      return;
    }
    (async () => {
      const resp = await $.get<PluginDetail>(
        `app/extension/getPlugin/${pluginId}`,
      );
      if (!resp.isOk) return;
      setDetail(resp.data);
    })();
  }, [pluginId]);

  if (!pluginId || !boardId) return null;

  const title = String(detail?.name || "").trim() || pluginId;

  const tryAutoSaveBoard = async () => {
    if (!boardId || !board) return;
    if (savingRef.current) return;
    if (draggingBlockId && String(draggingBlockId).startsWith(boardId))
      return;
    const savedKey = savedBoardKeyRef.current;
    if (!savedKey) return;
    if (boardKey === savedKey) return;

    savingRef.current = true;
    try {
      const action = await dispatch(onSaveBoard({ id: boardId }));
      if (onSaveBoard.fulfilled.match(action)) {
        savedBoardKeyRef.current = $.toKey(action.payload);
      }
    } finally {
      savingRef.current = false;
    }
  };

  return (
    <TimeContext.Provider
      value={{ startTime, endTime, relativeTime, refreshTime, onUpdateTime }}
    >
      <div className={classnames(styles.container)}>
        <CustomAppHeader
          pluginId={pluginId}
          title={title}
          description={detail?.description}
          icon={detail?.icon}
          lastUpdatedTime={detail?.lastUpdatedTime}
          startTime={startTime}
          endTime={endTime}
          relativeTime={relativeTime}
          onUpdateTime={onUpdateTime}
          onAddBlock={() => {
            if (!inEditTabs.includes(panel.activeTabId)) {
              dispatch(onEditBoard(panel.activeTabId));
            }
            dispatch(
              onSetAddBlockContext({
                boardId,
                tabId: panel.activeTabId,
              }),
            );
            dispatch(onShowAdd(true));
          }}
          onPluginUpdated={(next) => {
            setDetail((prev) => {
              if (!prev) return prev;
              return { ...prev, ...next };
            });
          }}
        />
        <div
          className={styles.content}
          onMouseLeave={() => {
            void tryAutoSaveBoard();
          }}
        >
          <BlocksBoard panel={panel} />
        </div>
        <BlockConfig />
        <ActionsModal />
      </div>
    </TimeContext.Provider>
  );
};

export default CustomApp;

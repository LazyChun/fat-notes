import React, { useContext, useEffect, useMemo } from "react";
import styles from "./FunctionRender.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { Spin, Empty } from "antd";
import { useSafeState } from "ahooks";
import { groupBy, isEqual } from "lodash";
import { ActionExecContext, TimeContext } from "contexts";
import { BlockType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import blockModalService from "reducers/blockModal/blockModalService";
import { onRemoveToEventItems } from "reducers/frame/eventSlice";

type FuncIndexItem = {
  funcId: string;
  funcName?: string;
  description?: string;
  boardId?: string;
  bookId?: string;
  createTime?: string;
  lastUpdatedTime?: string;
};

type FuncRenderData = {
  func: FuncIndexItem;
  funcFolder: string;
  boardId: string;
  boardPath: string;
  cols: number;
  wBox: BlockOptions.ItemsBox;
  blocks: Block.Item[];
};

interface FunctionRenderProps {
  item: Block.Item;
  inConfig?: boolean;
}

const normalizeBlocks = (blocks: Block.Item[], boardId: string) => {
  return blocks.map((w) => {
    return { ...w, boardId };
  });
};

const FunctionRender = (props: FunctionRenderProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const funcId = item.options?.functionRender?.funcId;
  const [loading, setLoading] = useSafeState(false);
  const [data, setData] = useSafeState<FuncRenderData | null>(null);
  const { startTime, endTime, relativeTime, refreshTime } =
    useContext(TimeContext);

  useEffect(() => {
    const id = String(funcId || "").trim();
    if (!id) {
      setData(null);
      return;
    }
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const resp = await $.get<FuncRenderData>("app/func/getFuncRender", {
          funcId: id,
        });
        if (cancelled) return;
        if (resp.isOk) {
          setData(resp.data || null);
        } else {
          setData(null);
        }
      } catch {
        if (!cancelled) {
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [funcId, setData, setLoading]);

  const renderBlocks = useMemo(() => {
    if (!data?.blocks) {
      return [];
    }
    return normalizeBlocks(data.blocks, item.boardId);
  }, [data?.blocks, item.boardId]);

  const box = useMemo(() => {
    return data?.wBox;
  }, [data?.wBox]);

  const cols = useMemo(() => {
    return data?.cols || 24;
  }, [data?.cols]);

  const boxBlockIds = useMemo(() => {
    return (box?.blocks || [])
      .map((rel) => String(rel.id || "").trim())
      .filter((id) => id && id !== item.id);
  }, [item.id, box?.blocks]);

  const modalLikeBlocks = useMemo(() => {
    return (renderBlocks || []).filter((w) => {
      return (
        w.type === BlockType.modal ||
        w.type === BlockType.drawer ||
        w.type === BlockType.message ||
        w.type === BlockType.notification
      );
    });
  }, [renderBlocks]);

  const renderedBlockIds = useMemo(() => {
    const ids = new Set<string>();
    for (const id of boxBlockIds) {
      ids.add(id);
    }
    for (const w of modalLikeBlocks) {
      const wid = String(w.id || "").trim();
      if (wid && wid !== item.id) {
        ids.add(wid);
      }
    }
    return Array.from(ids);
  }, [item.id, modalLikeBlocks, boxBlockIds]);

  const modalLikeBlockMap = useMemo(() => {
    const map = new Map<string, Block.Item>();
    for (const w of modalLikeBlocks) {
      map.set(w.id, w);
    }
    return map;
  }, [modalLikeBlocks]);

  const relateEventItems = useAppSelector(
    (state) =>
      state.eventAction.actionsStorage?.[item.boardId]?.filter(
        (e) =>
          e.boardId === item.boardId &&
          (e.type === "relate" || e.type === "filter"),
      ) || [],
    isEqual,
  );

  useEffect(() => {
    if (inConfig) return;
    if (!relateEventItems || relateEventItems.length === 0) return;
    if (modalLikeBlockMap.size === 0) return;

    const toModalLikeItems = relateEventItems.filter((e) =>
      modalLikeBlockMap.has(e.toBlockId),
    );
    if (toModalLikeItems.length === 0) return;

    const grouped = groupBy(toModalLikeItems, (e) => e.toBlockId);
    const removeEventIds: string[] = [];
    const time = { startTime, endTime, relativeTime, refreshTime };
    for (const [targetBlockId, items] of Object.entries(grouped)) {
      const targetBlock = modalLikeBlockMap.get(targetBlockId);
      if (!targetBlock) continue;

      const openCloseIds = (items || [])
        .filter((eItem) => {
          const lines = eItem.pipeLines || [];
          return lines.some(
            (l) =>
              l?.out?.dimension === "[open]" || l?.out?.dimension === "[close]",
          );
        })
        .map((e) => e.id);

      const signal = (items || []).reduce<"open" | "close" | null>(
        (acc, eItem) => {
          const lines = eItem.pipeLines || [];
          if (lines.some((l) => l?.out?.dimension === "[open]")) {
            return "open";
          }
          if (lines.some((l) => l?.out?.dimension === "[close]")) {
            return acc || "close";
          }
          return acc;
        },
        null,
      );

      if (targetBlock.type === BlockType.modal) {
        const modalInstId = `block_modal_${item.boardId}_${targetBlockId}`;
        if (signal === "open") {
          blockModalService.showModal(modalInstId, {
            kind: "block",
            boardId: item.boardId,
            blockId: targetBlockId,
            blockItem: targetBlock,
            boardPath: data?.boardPath,
            renderedBlockIds,
            blocksOverride: renderBlocks,
            time,
          });
          removeEventIds.push(...openCloseIds);
          continue;
        }
        if (signal === "close") {
          blockModalService.hideModal(modalInstId);
          removeEventIds.push(...openCloseIds);
        }
        continue;
      }

      if (targetBlock.type === BlockType.drawer) {
        const drawerInstId = `block_drawer_${item.boardId}_${targetBlockId}`;
        if (signal === "open") {
          blockModalService.showDrawer(drawerInstId, {
            kind: "block",
            boardId: item.boardId,
            blockId: targetBlockId,
            blockItem: targetBlock,
            boardPath: data?.boardPath,
            renderedBlockIds,
            blocksOverride: renderBlocks,
            time,
          });
          removeEventIds.push(...openCloseIds);
          continue;
        }
        if (signal === "close") {
          blockModalService.hideDrawer(drawerInstId);
          removeEventIds.push(...openCloseIds);
        }
        continue;
      }

      if (targetBlock.type === BlockType.message) {
        const messageInstId = `block_message_${item.boardId}_${targetBlockId}`;
        if (signal === "open") {
          blockModalService.showMessage(messageInstId, {
            kind: "block",
            boardId: item.boardId,
            blockId: targetBlockId,
            blockItem: targetBlock,
            boardPath: data?.boardPath,
            renderedBlockIds,
            blocksOverride: renderBlocks,
            time,
          });
          removeEventIds.push(...openCloseIds);
          continue;
        }
        if (signal === "close") {
          blockModalService.hideMessage(messageInstId);
          removeEventIds.push(...openCloseIds);
        }
        continue;
      }

      if (targetBlock.type === BlockType.notification) {
        const notificationInstId = `block_notification_${item.boardId}_${targetBlockId}`;
        if (signal === "open") {
          blockModalService.showNotification(notificationInstId, {
            kind: "block",
            boardId: item.boardId,
            blockId: targetBlockId,
            blockItem: targetBlock,
            boardPath: data?.boardPath,
            renderedBlockIds,
            blocksOverride: renderBlocks,
            time,
          });
          removeEventIds.push(...openCloseIds);
          continue;
        }
        if (signal === "close") {
          blockModalService.hideNotification(notificationInstId);
          removeEventIds.push(...openCloseIds);
        }
        continue;
      }
    }

    if (removeEventIds.length > 0) {
      dispatch(
        onRemoveToEventItems({
          boardId: item.boardId,
          eventIds: removeEventIds,
        }),
      );
    }
  }, [
    data?.boardPath,
    dispatch,
    inConfig,
    item.boardId,
    modalLikeBlockMap,
    relateEventItems,
    renderedBlockIds,
    renderBlocks,
  ]);

  const showEmpty = useMemo(() => {
    if (loading) return false;
    if (!String(funcId || "").trim()) return true;
    if (!data) return true;
    if (!box?.blocks?.length) return true;
    return false;
  }, [data, funcId, loading, box?.blocks]);

  const content = useMemo(() => {
    if (loading) {
      return (
        <div className={classNames(styles.stateWrap)}>
          <Spin />
        </div>
      );
    }
    if (showEmpty) {
      return (
        <div className={classNames(styles.stateWrap)}>
          <Empty />
        </div>
      );
    }
    return (
      <div className={classNames(styles.blocksWrap)}>
        <ActionExecContext.Provider
          value={{
            boardPath: data?.boardPath,
            renderedBlockIds,
            blocksOverride: renderBlocks,
          }}
        >
          <BlocksBox
            cols={cols}
            boardId={item.boardId}
            blockId={item.id}
            box={box}
            onUpdateBox={() => {}}
            readonly={true}
            inConfig={inConfig}
            blocksOverride={renderBlocks}
          />
        </ActionExecContext.Provider>
      </div>
    );
  }, [
    cols,
    data?.boardPath,
    item.boardId,
    item.id,
    loading,
    renderedBlockIds,
    renderBlocks,
    showEmpty,
    box,
    inConfig,
  ]);

  const viewItem = useMemo(() => {
    if (!data?.func?.funcName) {
      return item;
    }
    const currentName = String(item.title || "").trim();
    if (currentName) {
      return item;
    }
    return { ...item, title: data.func.funcName };
  }, [data?.func?.funcName, item]);

  return (
    <BlockFrame item={viewItem} inConfig={inConfig}>
      <div className={classNames(styles.container)}>{content}</div>
    </BlockFrame>
  );
};

export default React.memo(FunctionRender, isEqual);

import React, { useContext, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Message.less";
import { BlockFrame, BlocksBox } from "../";
import { useAppDispatch } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { basic } from "utils";
import { useBlockEvents } from "hooks";
import blockModalService from "reducers/blockModal/blockModalService";
import { ActionExecContext, TimeContext } from "contexts";
interface MessageWidgetProps {
  item: Block.Item;
  inConfig?: boolean;
}

const MessageWidget = (props: MessageWidgetProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const { toEItems, onRemoveEventItems } = useBlockEvents({ bConfig: item });
  const actionExec = useContext(ActionExecContext);
  const { startTime, endTime, relativeTime, refreshTime } =
    useContext(TimeContext);

  const msgConf = item.options?.message;
  const contentType = msgConf?.contentType || "text";
  const contentText = String(msgConf?.content || "").trim();

  const contentItemsBox = msgConf?.contentItemsBox || {
    id: basic.uuid(),
    blocks: [],
  };

  const handleUpdateBox = (box: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        message: { ...item.options?.message, contentItemsBox: box },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  const messageInstId = useMemo(() => {
    return `widget_message_${item.boardId}_${item.id}`;
  }, [item.boardId, item.id]);

  useEffect(() => {
    if (inConfig) return;
    if (!toEItems || toEItems.length === 0) return;

    const openCloseEventIds = toEItems
      .filter((eItem) => {
        const lines = eItem.pipeLines || [];
        return lines.some(
          (l) =>
            l?.out?.dimension === "[open]" || l?.out?.dimension === "[close]",
        );
      })
      .map((e) => e.id);

    const signal = toEItems.reduce<"open" | "close" | null>((acc, eItem) => {
      const lines = eItem.pipeLines || [];
      if (lines.some((l) => l?.out?.dimension === "[open]")) {
        return "open";
      }
      if (lines.some((l) => l?.out?.dimension === "[close]")) {
        return acc || "close";
      }
      return acc;
    }, null);

    if (signal === "open") {
      blockModalService.showMessage(messageInstId, {
        kind: "block",
        boardId: item.boardId,
        blockId: item.id,
        blockItem: item,
        boardPath: actionExec?.boardPath,
        renderedBlockIds: actionExec?.renderedBlockIds,
        blocksOverride: actionExec?.blocksOverride,
        time: { startTime, endTime, relativeTime, refreshTime },
      });
      if (openCloseEventIds.length > 0) {
        onRemoveEventItems(openCloseEventIds);
      }
      return;
    }
    if (signal === "close") {
      blockModalService.hideMessage(messageInstId);
      if (openCloseEventIds.length > 0) {
        onRemoveEventItems(openCloseEventIds);
      }
    }
  }, [actionExec, inConfig, item.boardId, item.id, messageInstId, toEItems]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <div className={styles.content}>
          {contentType === "itemsBox" ? (
            <BlocksBox
              cols={item.layout?.w || 24}
              boardId={item.boardId}
              blockId={item.id}
              box={contentItemsBox}
              onUpdateBox={handleUpdateBox}
            />
          ) : (
            <div className={styles.previewText}>{contentText}</div>
          )}
        </div>
      </div>
    </BlockFrame>
  );
};

export default MessageWidget;

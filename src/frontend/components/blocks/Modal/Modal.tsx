import React, { useContext, useEffect, useMemo } from "react";
import styles from "./Modal.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { useAppDispatch } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useBlockEvents } from "hooks";
import blockModalService from "reducers/blockModal/blockModalService";
import { ActionExecContext, TimeContext } from "contexts";
interface ModalProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Modal = (props: ModalProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const { toEItems, onRemoveEventItems } = useBlockEvents({ bConfig: item });
  const actionExec = useContext(ActionExecContext);
  const { startTime, endTime, relativeTime, refreshTime } =
    useContext(TimeContext);

  const modalConf = item.options?.modal;

  const modalInstId = useMemo(() => {
    return `widget_modal_${item.boardId}_${item.id}`;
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
      blockModalService.showModal(modalInstId, {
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
      blockModalService.hideModal(modalInstId);
      if (openCloseEventIds.length > 0) {
        onRemoveEventItems(openCloseEventIds);
      }
    }
  }, [inConfig, item.boardId, item.id, modalInstId, toEItems]);

  const handleUpdateBox = (box: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        modal: { ...item?.options?.modal, box },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlocksBox
          cols={item.layout?.w || 24}
          boardId={item.boardId}
          blockId={item.id}
          box={modalConf?.box}
          onUpdateBox={handleUpdateBox}
        />
      </div>
    </BlockFrame>
  );
};

export default Modal;

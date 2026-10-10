import React, { useContext, useEffect, useMemo } from "react";
import styles from "./Drawer.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { useAppDispatch } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useBlockEvents } from "hooks";
import blockModalService from "reducers/blockModal/blockModalService";
import { ActionExecContext, TimeContext } from "contexts";

interface DrawerProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Drawer = (props: DrawerProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const { toEItems, onRemoveEventItems } = useBlockEvents({ bConfig: item });
  const actionExec = useContext(ActionExecContext);
  const { startTime, endTime, relativeTime, refreshTime } =
    useContext(TimeContext);

  const drawerConf = item.options?.drawer;

  const drawerInstId = useMemo(() => {
    return `widget_drawer_${item.boardId}_${item.id}`;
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
      blockModalService.showDrawer(drawerInstId, {
        kind: "block",
        boardId: item.boardId,
        blockId: item.id,
        boardPath: actionExec?.boardPath,
        renderedBlockIds: actionExec?.renderedBlockIds,
        blocksOverride: actionExec?.blocksOverride,
        blockItem: actionExec?.blocksOverride ? item : undefined,
        time: { startTime, endTime, relativeTime, refreshTime },
      });
      if (openCloseEventIds.length > 0) {
        onRemoveEventItems(openCloseEventIds);
      }
      return;
    }
    if (signal === "close") {
      blockModalService.hideDrawer(drawerInstId);
      if (openCloseEventIds.length > 0) {
        onRemoveEventItems(openCloseEventIds);
      }
    }
  }, [
    actionExec?.boardPath,
    actionExec?.renderedBlockIds,
    actionExec?.blocksOverride,
    drawerInstId,
    inConfig,
    item.boardId,
    item.id,
    toEItems,
  ]);

  const handleUpdateBox = (box: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        drawer: { ...item?.options?.drawer, box },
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
          box={drawerConf?.box}
          onUpdateBox={handleUpdateBox}
        />
      </div>
    </BlockFrame>
  );
};

export default Drawer;

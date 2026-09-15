import React, { useMemo } from "react";
import styles from "./Splitter.less";
import { BlockFrame, BlocksBox } from "../";
import { useAppSelector, useAppDispatch } from "reducers/store";
import classNames from "classnames";
import { Splitter } from "antd";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { isEqual, isNil, last } from "lodash";
import { block } from "utils";

interface SplitterProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 分割面板
const FatSplitter = (props: SplitterProps) => {
  const { item, inConfig } = props;
  const board = useAppSelector(
    (state) => state.board?.boards?.find((b) => b.id === item.boardId),
    isEqual
  );
  const allWidgets = useMemo(() => {
    return board?.blocks || [];
  }, [board?.blocks]);
  const dispatch = useAppDispatch();
  // 拖拽中的组件id
  const draggingBlockId = useAppSelector((state) => {
    let draggingId = state.board.draggingBlockId || "";
    if (draggingId.startsWith(item.boardId)) {
      return last(draggingId.split("_")) || "";
    }
    return draggingId;
  }, isEqual);
  const [panels, cols, lazy, direction, hasDraggingWidget] = useMemo(() => {
    const splitter = item.options?.splitter;
    const sPanels = splitter?.panels || [];
    const cols =
      splitter?.direction === "horizontal"
        ? (item.layout?.w || 1) / sPanels.length
        : item.layout?.w;
    const lazy = splitter?.lazy;
    const direction = splitter?.direction as "horizontal" | "vertical";
    // panel中是否有正在拖拽的组件
    const hasDraggingWidget = sPanels.find((panel) => {
      if (panel.box?.blocks?.find((w) => w.id === draggingBlockId)) {
        return true;
      }
      if (
        panel.box?.blocks?.find((w) => {
          const blockItem = allWidgets.find((item) => item.id === w.id);
          if (block.isChildBlock(allWidgets, blockItem, draggingBlockId)) {
            return true;
          }
          return false;
        })
      ) {
        return true;
      }
      return false;
    });
    return [sPanels, cols, lazy, direction, hasDraggingWidget];
  }, [item.options?.splitter, item.layout?.w, draggingBlockId, allWidgets]);

  // 更新wBox
  const handleUpdateWBox = (panelId: string, newBox: BlockOptions.ItemsBox) => {
    const panel = panels.find((item) => item.id === panelId);
    if (!panel) {
      return;
    }

    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        splitter: {
          ...item?.options?.splitter,
          panels: panels.map((p) => {
            if (p.id === panelId) {
              return { ...p, box: newBox };
            }
            const newBoxWidgetIds =
              newBox?.blocks?.map((item) => item.id) || [];
            return {
              ...p,
              box: {
                ...p.box,
                blocks:
                  p.box?.blocks?.filter(
                    (w) => !newBoxWidgetIds.includes(w.id)
                  ) || [],
              },
            };
          }),
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <Splitter layout={direction} lazy={lazy}>
          {panels.map((panel) => {
            return (
              <Splitter.Panel
                key={panel.id}
                style={{ overflow: hasDraggingWidget ? "unset" : "auto" }}
                defaultSize={
                  !isNil(panel.defaultSize)
                    ? `${panel.defaultSize}${panel.defaultSizeUnit}`
                    : undefined
                }
                min={
                  !isNil(panel.minSize)
                    ? `${panel.minSize}${panel.minSizeUnit}`
                    : undefined
                }
                max={
                  !isNil(panel.maxSize)
                    ? `${panel.minSize}${panel.minSizeUnit}`
                    : undefined
                }
                resizable={panel.resizable}
              >
                <BlocksBox
                  boardId={item.boardId}
                  blockId={item.id}
                  cols={cols}
                  wBox={panel.box}
                  onUpdateWBox={(newBox) => handleUpdateWBox(panel.id, newBox)}
                />
              </Splitter.Panel>
            );
          })}
        </Splitter>
      </div>
    </BlockFrame>
  );
};

export default FatSplitter;

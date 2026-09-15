import React, { useEffect, useMemo, useRef } from "react";
import styles from "./FilePreviewBoard.less";
import classNames from "classnames";
import { block as blockUtils } from "utils";
import { Block as FBlock } from "components";
import { useBoardDetail, useI18n } from "hooks";
import { GridStack } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import AutoSizer from "react-virtualized-auto-sizer";

const COLS_SPLIT = 24;
const ROW_HEIGHT = 8;
const LAYOUT_MARGIN: [number, number] = [2, 2];

interface FilePreviewBoardProps {
  boardId: string;
}

interface FilePreviewBoardContentProps {
  boardId: string;
  panelHeight: number;
}

const FilePreviewBoardContent: React.FC<FilePreviewBoardContentProps> = (
  props,
) => {
  const { boardId, panelHeight } = props;
  const { board, loading } = useBoardDetail({ boardId });
  const i18n = useI18n();
  const blocks = board?.blocks || [];

  const gridRef = useRef<GridStack | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const boardBlocks = useMemo(() => {
    return blockUtils.filterBoardBlocks(blocks);
  }, [$.toKey(blocks)]);

  // 初始化 GridStack
  useEffect(() => {
    if (!containerRef.current || gridRef.current) return;

    const grid = GridStack.init(
      {
        column: COLS_SPLIT,
        cellHeight: ROW_HEIGHT,
        margin: LAYOUT_MARGIN[0],
        float: false,
        animate: true,
        staticGrid: true,
        minRow: 0,
        sizeToContent: false,
      },
      containerRef.current,
    );

    gridRef.current = grid;

    return () => {
      gridRef.current?.destroy(false);
      gridRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 当 block 增删时：注册新元素 / 移除旧元素
  const prevBlockIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const currentIds = new Set(boardBlocks.map((w) => w.id));
    const prevIds = prevBlockIdsRef.current;

    // 移除已不存在的 block
    prevIds.forEach((id) => {
      if (!currentIds.has(id)) {
        const el = grid
          .getGridItems()
          .find((el) => (el as any).gridstackNode?.id === id);
        if (el) {
          grid.removeWidget(el, false, false);
        }
      }
    });

    // 注册新增的 block
    boardBlocks.forEach((w) => {
      if (!prevIds.has(w.id)) {
        const el = document.querySelector<HTMLElement>(
          `[data-block-id="${w.id}"]`,
        );
        if (el) {
          grid.makeWidget(el);
        }
      }
    });

    prevBlockIdsRef.current = currentIds;
  }, [boardBlocks]);

  if (loading && !board) {
    return (
      <div className={classNames(styles.stateWrap)}>
        {i18n.text("block.add.file.preview.loading")}
      </div>
    );
  }
  if (!board) {
    return (
      <div className={classNames(styles.stateWrap)}>
        {i18n.text("block.add.file.preview.empty")}
      </div>
    );
  }
  return (
    <div
      ref={containerRef}
      className={classNames("grid-stack", styles.board)}
      style={{ minHeight: panelHeight }}
    >
      {boardBlocks.map((item) => {
        const pos = item.layout || {};
        return (
          <div
            key={item.id}
            className="grid-stack-item"
            data-block-id={item.id}
            gs-id={item.id}
            gs-x={pos.x ?? 0}
            gs-y={pos.y ?? 0}
            gs-w={pos.w ?? 1}
            gs-h={pos.h ?? 1}
          >
            <div className="grid-stack-item-content">
              <FBlock
                item={item}
                boardId={item.boardId}
                wrapId={boardId}
                allLinklines={[]}
                rowHeight={ROW_HEIGHT}
                readonly={true}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const FilePreviewBoard: React.FC<FilePreviewBoardProps> = (props) => {
  const { boardId } = props;
  return (
    <div className={classNames(styles.container)}>
      <AutoSizer disableWidth={true}>
        {({ height }) => (
          <FilePreviewBoardContent boardId={boardId} panelHeight={height} />
        )}
      </AutoSizer>
    </div>
  );
};

export default FilePreviewBoard;

import React, { useEffect, useRef } from "react";
import classNames from "classnames";
import { Block as FBlock } from "components";
import { GridStack } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import AutoSizer from "react-virtualized-auto-sizer";
import styles from "./FuncBoard.less";

const COLS_SPLIT = 24;
const ROW_HEIGHT = 8;
const LAYOUT_MARGIN: [number, number] = [2, 2];

interface FuncBoardProps {
  blockItem: Block.Item;
}

interface _FuncBoardProps extends FuncBoardProps {
  panelHeight: number;
}

const _FuncBoard: React.FC<_FuncBoardProps> = (props) => {
  const { blockItem, panelHeight } = props;

  const gridRef = useRef<GridStack | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const blockItemRef = useRef(blockItem);
  blockItemRef.current = blockItem;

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

  // 当 block 变更时：注册新元素
  const prevBlockIdRef = useRef<string | null>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const currentId = blockItem.id;
    const prevId = prevBlockIdRef.current;

    // 移除旧 block
    if (prevId && prevId !== currentId) {
      const el = grid
        .getGridItems()
        .find((el) => (el as any).gridstackNode?.id === prevId);
      if (el) {
        grid.removeWidget(el, false, false);
      }
    }

    // 注册新 block
    if (prevId !== currentId) {
      const el = document.querySelector<HTMLElement>(
        `[data-block-id="${currentId}"]`,
      );
      if (el) {
        grid.makeWidget(el);
      }
    }

    prevBlockIdRef.current = currentId;
  }, [blockItem]);

  const pos = blockItem.layout || {};
  return (
    <div
      ref={containerRef}
      className={classNames("grid-stack", styles.board)}
      style={{ minHeight: panelHeight }}
    >
      <div
        key={blockItem.id}
        className="grid-stack-item"
        data-block-id={blockItem.id}
        gs-id={blockItem.id}
        gs-x={pos.x ?? 0}
        gs-y={pos.y ?? 0}
        gs-w={pos.w ?? 1}
        gs-h={pos.h ?? 1}
      >
        <div className="grid-stack-item-content">
          <FBlock
            item={blockItem}
            boardId={blockItem.boardId}
            wrapId={blockItem.id}
            allLinklines={[]}
            rowHeight={ROW_HEIGHT}
            readonly={true}
          />
        </div>
      </div>
    </div>
  );
};

const FuncBoard: React.FC<FuncBoardProps> = React.memo((props) => {
  return (
    <div className={styles.container}>
      <AutoSizer disableWidth={true}>
        {({ height }) => <_FuncBoard {...props} panelHeight={height} />}
      </AutoSizer>
    </div>
  );
});

export default FuncBoard;

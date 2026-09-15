import React, { useMemo, useCallback, useEffect, useRef } from "react";
import styles from "./FileTreeItem.less";
import classNames from "classnames";
import { HighLightText, Icon, Tip } from "components";
import { IconType, BlockType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { board, block } from "utils";
import { GridStack } from "gridstack";

interface FileTreeItemProps {
  catalog: Book.Catalog;
  onPreview: (boardId: string) => void;
  searchText?: string;
}

const FileTreeItem = (props: FileTreeItemProps) => {
  const { catalog, onPreview, searchText } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const ref = useRef<HTMLDivElement>(null);
  const sourceBoard = useAppSelector((state) =>
    state.board.boards.find((item) => item.id === catalog.id),
  );
  const droppingSize = useMemo(() => {
    const blocks = sourceBoard?.blocks || [];
    const boardBlocks = block.filterBoardBlocks(blocks);
    if (!boardBlocks.length) {
      return {
        w: board.getBlockW(BlockType.table),
        h: board.getBlockH(BlockType.table),
        type: BlockType.table,
      };
    }
    const xList = boardBlocks.map((item) => item?.layout?.x || 0);
    const yList = boardBlocks.map((item) => item?.layout?.y || 0);
    const rightList = boardBlocks.map(
      (item) => (item?.layout?.x || 0) + (item?.layout?.w || 1),
    );
    const bottomList = boardBlocks.map(
      (item) => (item?.layout?.y || 0) + (item?.layout?.h || 1),
    );
    const minX = Math.min(...xList);
    const minY = Math.min(...yList);
    const maxRight = Math.max(...rightList);
    const maxBottom = Math.max(...bottomList);
    return {
      w: Math.min(Math.max(maxRight - minX, 1), 24),
      h: Math.max(maxBottom - minY, 2),
      type: boardBlocks[0].type,
    };
  }, [sourceBoard]);
  const handlePreview = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    onPreview(catalog.id);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    (el as any).gridstackNode = {
      w: droppingSize.w,
      h: droppingSize.h,
      blockType: droppingSize.type,
      sourceType: "file",
      sourceBoardId: catalog.id,
    };
    GridStack.setupDragIn([el], {
      helper: "clone",
      appendTo: "body",
    });
  }, [droppingSize, catalog.id]);

  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <div
      ref={ref}
      className={classNames(styles.container)}
      title={catalog.name}
      {...({ "gs-w": droppingSize.w, "gs-h": droppingSize.h, "gs-x": 0, "gs-y": 0 } as any)}
    >
      <HighLightText
        className={classNames(styles.name)}
        searchText={searchText}
        highLightColor={"#F8D06B"}
      >
        {catalog.name}
      </HighLightText>
      <div className={classNames(styles.actions)}>
        <Tip type={"tooltip"} title={i18n.text("block.add.file.preview")}>
          <Icon
            button
            size={16}
            type={IconType.EYE}
            onClick={handlePreview}
            className={classNames(styles.previewIcon)}
          />
        </Tip>
      </div>
    </div>
  );
};

export default FileTreeItem;

import React, { useMemo } from "react";
import styles from "./RelateBlocks.less";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { AddRelateBlock, RelateBlockItem, EmptyLinkLines } from "./components";
import { useAppSelector } from "reducers/store";
import { arr, board } from "utils";
import { Else, If, Then, When } from "react-if";
import { isEmpty } from "lodash";

interface RelateBlocksProps {
  action: Block.Action;
  onUpdateRelate: (
    key: keyof Block.RelatePayload,
    value: string | string[],
  ) => void;
}

const RelateBlocks = (props: RelateBlocksProps) => {
  const { action, onUpdateRelate } = props;
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const boards = useAppSelector((state) => state.board.boards);
  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);
  // 可关联卡片选项
  const items = useMemo(() => {
    if (!currentBlock || !currentBoard) {
      return [];
    }
    const linkLines = currentBlock.linkLines || [];
    const otherBlocks = currentBoard.blocks?.filter(
      (w) => w.id !== currentBlock?.id,
    );
    const sOtherBlocks = arr.sortInFront(
      otherBlocks,
      linkLines.map((line) => line.toId),
    );
    return sOtherBlocks.map((w) => {
      const linkLine = linkLines.find((line) => line.toId === w.id);
      const normalizedName = String(w.title || "").trim();
      const blockTypeName = board.getBlockTypeName(w.type, i18n.text);
      return {
        linkLineId: linkLine?.id || `${currentBlock.id}_${w.id}_new`,
        blockId: w.id,
        blockType: w.type,
        blockName: normalizedName || blockTypeName || w.defaultTitle || "--",
      };
    });
  }, [currentBlock, currentBoard, i18n.locale]);

  const usedItems = useMemo(() => {
    const linkLineIds = action.relate?.linkLineIds || [];
    const orderMap = new Map(
      linkLineIds.map((linkLineId, index) => [linkLineId, index]),
    );
    return items
      ?.filter((item) => orderMap.has(item.linkLineId))
      ?.slice()
      ?.sort((a, b) => {
        return (
          (orderMap.get(a.linkLineId) ?? 0) - (orderMap.get(b.linkLineId) ?? 0)
        );
      });
  }, [items, action.relate?.linkLineIds]);

  const unusedItems = useMemo(() => {
    return items?.filter(
      (item) => !action.relate?.linkLineIds?.includes(item.linkLineId),
    );
  }, [items, action.relate?.linkLineIds]);
  return (
    <FatForm.Item label={i18n.text("action.relate.linkLine.title")}>
      <div className={styles.container}>
        <If condition={!isEmpty(items)}>
          <Then>
            <div className={styles.content}>
              {usedItems?.map((item) => {
                return (
                  <RelateBlockItem
                    key={item.linkLineId}
                    lineOption={item}
                    action={action}
                    options={items}
                    onUpdateRelate={onUpdateRelate}
                  />
                );
              })}
            </div>
            <When condition={!isEmpty(unusedItems)}>
              <AddRelateBlock
                action={action}
                options={items}
                onUpdateRelate={onUpdateRelate}
              />
            </When>
          </Then>
          <Else>
            <EmptyLinkLines />
          </Else>
        </If>
      </div>
    </FatForm.Item>
  );
};

export default RelateBlocks;

import React, { useMemo } from "react";
import { Select, Space } from "antd";
import styles from "./BlockSelector.less";
import { AnchorPositionModal } from "../../../index";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { Tip } from "components";
import { BlockDelete } from "../";
import {
  onEditLines,
  onEditLinkLines,
} from "reducers/block/blockActionSlice";
import { head } from "lodash";
import { basic, line, block } from "utils";
import { BlockType } from "enums";

interface BlockSelectorProps {
  lineOptions: Action.LinkLineOption[];
  lineOption: Action.LinkLineOption;
  action: Block.Action;
  onUpdateRelate: (
    key: keyof Block.RelatePayload,
    value: string | string[],
  ) => void;
}

const BlockSelector = (props: BlockSelectorProps) => {
  const { lineOptions, lineOption, action, onUpdateRelate } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const boards = useAppSelector((state) => state.board.boards);
  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);
  const linkLine = useMemo(() => {
    return currentBlock.linkLines?.find(
      (l) => l.id === lineOption?.linkLineId,
    );
  }, [lineOption, currentBlock.linkLines]);

  const usableLineOptions = useMemo(() => {
    const linkLineIds = action?.relate?.linkLineIds || [];
    const otherLinkLineIds = linkLineIds?.filter(
      (id) => id !== lineOption.linkLineId,
    );
    return lineOptions.filter(
      (item) => !otherLinkLineIds.includes(item.linkLineId),
    );
  }, [action, lineOptions]);

  const handleSelect = (value: string) => {
    if (value === lineOption.linkLineId) {
      return;
    }
    const nextOption = lineOptions.find((item) => item.linkLineId === value);
    if (!nextOption) {
      return;
    }

    const prevLinkLineId = lineOption.linkLineId;
    const linkLineIds = action?.relate?.linkLineIds || [];
    const currentLinkLines = currentBlock.linkLines || [];
    const currentLines = currentBlock.lines || [];
    const actions = currentBlock.actions || [];
    const otherActions = actions.filter((item) => item.id !== action.id);

    const existingTargetLinkLine = currentLinkLines.find(
      (l) => l.fromId === currentBlock.id && l.toId === nextOption.blockId,
    );

    const targetBlock = currentBoard?.blocks?.find(
      (w) => w.id === nextOption.blockId,
    );
    const targetQueries = targetBlock?.reqParams?.queries || [];
    const defaultTargetQuery = head(targetQueries);
    const targetQueryIdSet = new Set(targetQueries.map((q) => q.id));

    let nextLinkLineId = existingTargetLinkLine?.id || value;
    let nextLinkLines = currentLinkLines;

    if (value.endsWith("_new") && !existingTargetLinkLine) {
      const currentLinkLine = currentLinkLines.find(
        (l) => l.id === prevLinkLineId,
      );
      const usedByOtherAction = otherActions.some(
        (item) =>
          (item.actionId === "relate" || item.actionId === "filter") &&
          item.relate?.linkLineIds?.includes(prevLinkLineId),
      );
      const usedByOtherPipeline = currentLines.some(
        (item) =>
          item.actionId !== action.id && item.linkLineId === prevLinkLineId,
      );

      if (currentLinkLine && !usedByOtherAction && !usedByOtherPipeline) {
        nextLinkLineId = prevLinkLineId;
        if (targetBlock) {
          const [fromAnchor, toAnchor] = line.getDefaultRelateAnchors(
            currentBlock.layout,
            targetBlock.layout,
          );
          nextLinkLines = currentLinkLines.map((l) => {
            if (l.id !== prevLinkLineId) return l;
            return {
              ...l,
              toId: nextOption.blockId,
              fromAnchor,
              toAnchor,
            };
          });
        } else {
          nextLinkLines = currentLinkLines.map((l) => {
            if (l.id !== prevLinkLineId) return l;
            return {
              ...l,
              toId: nextOption.blockId,
            };
          });
        }
      } else {
        if (!targetBlock) {
          return;
        }
        const newLinkLineId = basic.uuid();
        nextLinkLineId = newLinkLineId;
        const [fromAnchor, toAnchor] = line.getDefaultRelateAnchors(
          currentBlock.layout,
          targetBlock.layout,
        );
        nextLinkLines = currentLinkLines.concat({
          id: newLinkLineId,
          fromId: currentBlock.id,
          toId: nextOption.blockId,
          fromAnchor,
          toAnchor,
        });
      }
    }

    const isTimeFilter = currentBlock?.type === BlockType.timeFilter;
    const targetType = nextOption.blockType || targetBlock?.type || "";
    const targetIsFlow = block.isFlowBlock(targetType);
    const targetIsScript = block.isScriptRelateBlock(targetType);
    const targetIsChart = block.isChartRelateTarget(
      targetBlock,
      nextOption.blockType,
    );
    const nextLines = currentLines.map((item) => {
      if (item.actionId !== action.id) return item;
      if (item.linkLineId !== prevLinkLineId) return item;

      const nextQueryId =
        item.in?.queryId && targetQueryIdSet.has(item.in.queryId)
          ? item.in.queryId
          : defaultTargetQuery?.id || "none";
      const currentIn = item.in?.dimension;
      const nextDimension = isTimeFilter
        ? "[time]"
        : (targetIsFlow || targetIsScript) &&
            !block.isCustomFlowRelateVarName(currentIn)
          ? block.suggestFlowRelateVarName(item.out?.dimension)
          : !targetIsFlow &&
              !targetIsScript &&
              !targetIsChart &&
              !block.isCustomFlowRelateVarName(currentIn)
            ? "value"
            : currentIn;

      return {
        ...item,
        linkLineId: nextLinkLineId,
        out: isTimeFilter
          ? { ...item.out, dimension: "[time]" }
          : item.out,
        in: {
          ...item.in,
          blockId: nextOption.blockId,
          queryId: isTimeFilter ? "" : nextQueryId,
          dimension: nextDimension,
        },
      };
    });

    dispatch(
      onEditLines({
        lines: nextLines,
      }),
    );

    const nextLinkLineIds = linkLineIds.map((id) => {
      if (id === prevLinkLineId) {
        return nextLinkLineId;
      }
      return id;
    });

    onUpdateRelate("linkLineIds", nextLinkLineIds);

    if (prevLinkLineId !== nextLinkLineId) {
      const usedByOtherAction = otherActions.some(
        (item) =>
          (item.actionId === "relate" || item.actionId === "filter") &&
          item.relate?.linkLineIds?.includes(prevLinkLineId),
      );
      const usedByAnyPipeline = nextLines.some(
        (item) => item.linkLineId === prevLinkLineId,
      );
      const usedByCurrentAction = nextLinkLineIds.includes(prevLinkLineId);

      if (!usedByOtherAction && !usedByAnyPipeline && !usedByCurrentAction) {
        nextLinkLines = nextLinkLines.filter((l) => l.id !== prevLinkLineId);
      }
    }

    if (nextLinkLines !== currentLinkLines) {
      dispatch(onEditLinkLines({ linkLines: nextLinkLines }));
    }
  };

  return (
    <div className={styles.container}>
      <Select
        className={styles.select}
        value={lineOption.linkLineId}
        onSelect={(v) => handleSelect(v)}
      >
        {usableLineOptions.map((item, index) => {
          return (
            <Select.Option
              value={item.linkLineId}
              key={item.linkLineId + index}
            >
              {item.blockName}
            </Select.Option>
          );
        })}
      </Select>
      <div style={{ flex: 1 }}></div>
      <Space size={16}>
        {linkLine && (
          <AnchorPositionModal
            linkLine={linkLine}
            selectedBgColor={"blue"}
            fromAnchor
            title={i18n.text("action.relate.line.out.title")}
          >
            <Tip text={i18n.text("action.relate.line.dot.hint")}>
              <div className={styles.anchor}>
                <div
                  className={styles.dot}
                  style={{ background: "blue" }}
                ></div>
                <div className={styles.text}>
                  {i18n.text("common.position." + linkLine.fromAnchor)}
                </div>
              </div>
            </Tip>
          </AnchorPositionModal>
        )}
        {linkLine && (
          <AnchorPositionModal
            title={i18n.text("action.relate.line.in.title")}
            linkLine={linkLine}
            selectedBgColor={"red"}
          >
            <Tip text={i18n.text("action.relate.line.dot.hint")}>
              <div className={styles.anchor}>
                <div className={styles.dot} style={{ background: "red" }}></div>
                <div className={styles.text}>
                  {i18n.text("common.position." + linkLine.toAnchor)}
                </div>
              </div>
            </Tip>
          </AnchorPositionModal>
        )}
      </Space>
      <div style={{ width: 16 }}></div>
      <BlockDelete
        action={action}
        lineOption={lineOption}
        onUpdateRelate={onUpdateRelate}
      />
    </div>
  );
};

export default BlockSelector;

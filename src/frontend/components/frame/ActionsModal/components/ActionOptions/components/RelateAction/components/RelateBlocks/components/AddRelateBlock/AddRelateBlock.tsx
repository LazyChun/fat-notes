import React, { useMemo } from "react";
import { useI18n } from "hooks";
import { PlusCircleOutlined } from "@ant-design/icons";
import styles from "./AddRelateBlock.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onEditLines,
  onEditLinkLines,
} from "reducers/block/blockActionSlice";
import { basic, line, block, action as actionUtils } from "utils";
import { get, head } from "lodash";
import { BlockType } from "enums";

interface AddRelateBlockProps {
  action: Block.Action;
  options: Action.LinkLineOption[];
  onUpdateRelate: (
    key: keyof Block.RelatePayload,
    value: string | string[]
  ) => void;
}

const AddRelateBlock = (props: AddRelateBlockProps) => {
  const { action, options, onUpdateRelate } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const boards = useAppSelector((state) => state.board.boards);
  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);
  const aLinkLineIds = action.relate?.linkLineIds || [];
  const lines = currentBlock.lines || [];
  const linkLines = currentBlock.linkLines || [];

  const defaultOutDimension = useMemo(() => {
    if (!currentBlock?.type) return "[value]";
    if (block.isTriggerBlock(currentBlock.type)) {
      return (
        head(
          actionUtils.getTriggerBlockOutDimensions(
            currentBlock.type,
            currentBlock,
          ),
        ) || "[value]"
      );
    }
    if (block.isFlowBlock(currentBlock.type)) {
      let flowConf: LogicFlow.Flow | undefined;
      if (currentBlock.type === BlockType.etlDag) {
        flowConf = get(currentBlock, "options.etlDag.etlFlow");
      } else if (currentBlock.type === BlockType.screenTask) {
        flowConf = get(currentBlock, "options.screenTask.screenFlow");
      } else if (currentBlock.type === BlockType.think) {
        flowConf = get(currentBlock, "options.think.thinkFlow");
      }
      const endNode = flowConf?.nodes?.find((n) => n.type === "end");
      const firstParam = head(endNode?.inParams || []);
      return firstParam?.name || "[value]";
    }
    return "[value]";
  }, [currentBlock]);

  // 添加控制管线
  const handleAdd = () => {
    const noUsedOption = options.find(
      (item) => !aLinkLineIds.includes(item.linkLineId)
    );
    if (!noUsedOption) {
      console.error("无可添加的组件");
      return;
    }
    const blocks = currentBoard?.blocks || [];
    const targetBlock = blocks.find(
      (item) => item.id === noUsedOption.blockId
    );
    const tQueries = targetBlock?.reqParams?.queries || [];
    const defaultTQuery = head(tQueries);
    const isTimeFilter = currentBlock?.type === BlockType.timeFilter;
    const targetIsFlow = block.isFlowBlock(targetBlock?.type || "");
    const outDimension = isTimeFilter
      ? block.TIME_FILTER_DIMENSION
      : defaultOutDimension;
    const newPipeline: Block.Pipeline = {
      id: basic.uuid(),
      actionId: action.id,
      linkLineId: noUsedOption.linkLineId.endsWith("_new")
        ? basic.uuid()
        : noUsedOption.linkLineId,
      out: {
        id: basic.uuid(),
        blockId: currentBlock.id,
        dimension: outDimension,
      },
      in: {
        id: basic.uuid(),
        blockId: noUsedOption.blockId,
        queryId: isTimeFilter ? "" : defaultTQuery?.id || "none",
        dimension: isTimeFilter
          ? block.TIME_FILTER_DIMENSION
          : targetIsFlow
            ? block.suggestFlowRelateVarName(outDimension)
            : "[value]",
        operator: "equal",
      },
    };
    // 如果是新的，就给action新增linkLineId
    if (noUsedOption.linkLineId.endsWith("_new")) {
      const newLinkLineId = newPipeline.linkLineId;

      const targetPos = targetBlock.layout;
      const [fAnchor, tAnchor] = line.getDefaultRelateAnchors(
        currentBlock.layout,
        targetPos
      );
      const newLinkLine: Block.LinkLine = {
        id: newLinkLineId,
        fromId: currentBlock.id,
        toId: noUsedOption.blockId,
        fromAnchor: fAnchor,
        toAnchor: tAnchor,
      };
      const newLinkLines = linkLines.concat(newLinkLine);
      dispatch(onEditLinkLines({ linkLines: newLinkLines }));
    }
    const newALinkLineIds = aLinkLineIds.concat(newPipeline.linkLineId);
    onUpdateRelate("linkLineIds", newALinkLineIds);
    dispatch(onEditLines({ lines: lines.concat(newPipeline) }));
  };
  return (
    <div className={styles.container} onClick={() => handleAdd()}>
      <PlusCircleOutlined />
      {i18n.text("action.relate.linkLine.add")}
    </div>
  );
};

export default AddRelateBlock;

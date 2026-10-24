import React, { useMemo } from "react";
import styles from "./LineOperations.less";
import { IconButton, Tip } from "components";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { When } from "react-if";
import { useI18n } from "hooks";
import { onEditLines } from "reducers/block/blockActionSlice";
import { basic, block, action as actionUtils } from "utils";
import { get, head } from "lodash";
import { BlockType } from "enums";

interface LineOperationsProps {
  pipeline: Block.Pipeline;
  isLastOne: boolean;
  isSingle: boolean;
  fallbackBlockId?: string;
  fallbackBlockType?: string;
}

const LineOperations = (props: LineOperationsProps) => {
  const { pipeline, isLastOne, isSingle, fallbackBlockId, fallbackBlockType } =
    props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const lines = currentBlock?.lines || [];
  const boards = useAppSelector((state) => state.board.boards);

  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);

  const toBlock = useMemo(() => {
    const targetId = block.resolveRelateTargetId(
      fallbackBlockId,
      pipeline?.in?.blockId,
    );
    return currentBoard?.blocks?.find((w) => w.id === targetId);
  }, [currentBoard, pipeline?.in?.blockId, fallbackBlockId]);

  const defaultOutDimension = useMemo(() => {
    if (!currentBlock?.type) return "[value]";
    if (block.isTriggerBlock(currentBlock.type)) {
      return (
        head(
          actionUtils.getTriggerBlockOutDimensions(
            currentBlock.type,
            currentBlock,
          ),
        ) ||
        "[value]"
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
  // 删除控制线
  const handleDelete = () => {
    const newLines = lines.filter((item) => item.id !== pipeline.id);
    dispatch(onEditLines({ lines: newLines }));
  };

  // 添加控制线
  const handleAdd = () => {
    const newPipeline: Block.Pipeline = {
      id: basic.uuid(),
      actionId: pipeline.actionId,
      linkLineId: pipeline.linkLineId,
      out: {
        id: basic.uuid(),
        blockId: currentBlock.id,
        dimension: defaultOutDimension,
      },
      in: {
        id: basic.uuid(),
        blockId: pipeline.in.blockId,
        queryId: pipeline.in.queryId,
        dimension: block.isFlowBlock(toBlock?.type || fallbackBlockType || "")
          ? block.suggestFlowRelateVarName(defaultOutDimension)
          : block.isChartRelateTarget(
                toBlock,
                fallbackBlockType || toBlock?.type,
              )
            ? "[value]"
            : defaultOutDimension,
        operator: "equal",
      },
    };
    const newLines = lines.concat(newPipeline);
    dispatch(onEditLines({ lines: newLines }));
  };

  return (
    <div className={styles.container}>
      <When condition={!isSingle}>
        <Tip text={i18n.text("action.relate.line.delete.hint")}>
          <IconButton size={24} type="icon" onClick={() => handleDelete()}>
            <MinusCircleOutlined />
          </IconButton>
        </Tip>
      </When>
      <When condition={isLastOne || isSingle}>
        <IconButton size={24} type="icon" onClick={() => handleAdd()}>
          <PlusCircleOutlined />
        </IconButton>
      </When>
    </div>
  );
};

export default LineOperations;

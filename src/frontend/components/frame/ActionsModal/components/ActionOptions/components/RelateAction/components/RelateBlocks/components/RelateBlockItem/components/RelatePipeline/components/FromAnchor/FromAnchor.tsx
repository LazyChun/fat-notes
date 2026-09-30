import React, { useMemo } from "react";
import styles from "./FromAnchor.less";
import { Select } from "antd";
import { useI18n, useDbs } from "hooks";
import { useAppSelector } from "reducers/store";
import { Tip } from "components";
import { block, action, board } from "utils";
import { BlockType } from "enums";
import { get } from "lodash";

interface FromAnchorProps {
  pipeline: Block.Pipeline;
  onUpdateLine: (line: Block.Pipeline) => void;
  dimensions: Block.FuncLabelPlus[];
}

const FromAnchor = (props: FromAnchorProps) => {
  const { pipeline, onUpdateLine, dimensions } = props;
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const boards = useAppSelector((state) => state.board.boards);
  const queries = currentBlock.reqParams.queries;
  const { getDsColByDsColumnId } = useDbs();

  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);
  const toBlock = useMemo(() => {
    return currentBoard?.blocks?.find((w) => w.id === pipeline?.in?.blockId);
  }, [currentBoard, pipeline]);

  const flowOutParams = useMemo(() => {
    if (!block.isFlowBlock(currentBlock?.type)) return [];
    let flowConf: LogicFlow.Flow | undefined;
    if (currentBlock.type === BlockType.etlDag) {
      flowConf = get(currentBlock, "options.etlDag.etlFlow");
    } else if (currentBlock.type === BlockType.screenTask) {
      flowConf = get(currentBlock, "options.screenTask.screenFlow");
    } else if (currentBlock.type === BlockType.think) {
      flowConf = get(currentBlock, "options.think.thinkFlow");
    }
    if (flowConf) {
      const endNode = flowConf.nodes?.find((n) => n.type === "end");
      return endNode?.inParams || [];
    }
    return [];
  }, [currentBlock]);

  // 选择出参维度
  const hanldeSelect = (v: string) => {
    onUpdateLine({ ...pipeline, out: { ...pipeline.out, dimension: v } });
  };
  // 选项是否包含值
  const valueInOptions = useMemo(() => {
    if (currentBlock?.type && block.isTriggerBlock(currentBlock?.type)) {
      const outDimensions = action.getTriggerBlockOutDimensions(
        currentBlock?.type,
      );
      const options = block.isModalBlock(toBlock?.type || "")
        ? Array.from(new Set(outDimensions.concat(["[open]", "[close]"])))
        : outDimensions;
      return options.includes(pipeline?.out?.dimension);
    }
    if (block.isFlowBlock(currentBlock?.type)) {
      return flowOutParams.some((p) => p.name === pipeline?.out?.dimension);
    }
    return ["[value]"]
      .concat(dimensions.map((d) => d?.dsColumnId))
      .includes(pipeline?.out?.dimension);
  }, [
    pipeline?.out?.dimension,
    dimensions,
    currentBlock.type,
    flowOutParams,
    toBlock?.type,
  ]);

  const blockType = useMemo(() => {
    return board.getBlockTypeName(currentBlock?.type, i18n.text);
  }, [currentBlock?.type, i18n.locale]);

  const optionsChildren = useMemo(() => {
    if (block.isChartBlock(currentBlock?.type)) {
      return (
        <>
          <Select.Option value={"[value]"}>
            {i18n.text("action.relate.line.metricValue")}
          </Select.Option>
          {dimensions.map((d) => {
            const query = queries.find((q) => q.id === d.queryId);
            const dsCol = getDsColByDsColumnId(query, d.dsColumnId);
            return (
              <Select.Option key={d.id} value={d.dsColumnId}>
                {dsCol.name}
              </Select.Option>
            );
          })}
        </>
      );
    }
    if (block.isTriggerBlock(currentBlock?.type)) {
      const outDimensions = action.getTriggerBlockOutDimensions(
        currentBlock?.type,
      );
      const options = block.isModalBlock(toBlock?.type || "")
        ? Array.from(new Set(outDimensions.concat(["[open]", "[close]"])))
        : outDimensions;
      return options.map((d) => (
        <Select.Option key={d} value={d}>
          {i18n.text(`action.relate.out.dimension.${d}`, {
            blockType: blockType,
          })}
        </Select.Option>
      ));
    }
    if (block.isFlowBlock(currentBlock?.type)) {
      return flowOutParams.map((param) => (
        <Select.Option key={param.id} value={param.name}>
          {param.name}
        </Select.Option>
      ));
    }
    return null;
  }, [currentBlock?.type, dimensions, flowOutParams, toBlock?.type]);

  return (
    <div className={styles.container}>
      <div className={styles.text}>{i18n.text("action.relate.line.out")}</div>
      <Select
        placeholder={i18n.text("action.relate.line.out.placeholder")}
        onSelect={(v) => hanldeSelect(v)}
        value={pipeline?.out?.dimension}
        className={styles.selector}
        size={"small"}
        labelRender={
          valueInOptions
            ? undefined
            : () => (
                <Tip text={i18n.text("action.dimension.delete.hint")}>
                  <div>--</div>
                </Tip>
              )
        }
      >
        {optionsChildren}
      </Select>
    </div>
  );
};

export default FromAnchor;

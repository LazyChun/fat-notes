import React, { useMemo } from "react";
import styles from "./ArrowLine.less";
import { Select } from "antd";
import { Tip } from "components";
import { filter, block } from "utils";
import { BlockType } from "enums";
import { useDbs, useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { When } from "react-if";

interface ArrowLineProps {
  pipeline: Block.Pipeline;
  onUpdateLine: (line: Block.Pipeline) => void;
  dimensions: Block.FuncLabelPlus[];
  fallbackBlockId?: string;
  fallbackBlockType?: string;
}

// 箭头连接线
const ArrowLine = (props: ArrowLineProps) => {
  const { onUpdateLine, pipeline, dimensions, fallbackBlockId, fallbackBlockType } =
    props;
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const boards = useAppSelector((state) => state.board.boards);
  // 当前board
  const currentBoard = useMemo(() => {
    return boards.find((b) => b.id === currentBlock?.boardId);
  }, [boards, currentBlock]);
  // 目标组件
  const toBlock = useMemo(() => {
    const targetId = block.resolveRelateTargetId(
      fallbackBlockId,
      pipeline?.in?.blockId,
    );
    return currentBoard?.blocks?.find((w) => w.id === targetId);
  }, [currentBoard, pipeline?.in?.blockId, fallbackBlockId]);
  const isChartTarget = useMemo(() => {
    return block.isChartRelateTarget(toBlock, fallbackBlockType || toBlock?.type);
  }, [toBlock, fallbackBlockType]);
  const isFlowTarget = useMemo(() => {
    return block.isFlowBlock(toBlock?.type || fallbackBlockType || "");
  }, [toBlock?.type, fallbackBlockType]);
  const { getDbColByDsColIdAndQuery } = useDbs();

  // 输出源数据类型
  const outDataType = useMemo(() => {
    const oDimension = pipeline?.out?.dimension;
    if (oDimension !== "[value]") {
      const outD = dimensions.find((d) => d.dsColumnId === oDimension);
      if (outD) {
        const query = currentBlock?.reqParams?.queries?.find(
          (q) => q.id === outD.queryId,
        );
        if (query) {
          const dbCol = getDbColByDsColIdAndQuery(outD.dsColumnId, query);
          if (dbCol) {
            return dbCol?.dataType;
          }
        }
      }
    }
    return "number";
  }, [dimensions, pipeline?.out, currentBlock]);

  // 输入源数据类型
  const inDataType = useMemo(() => {
    if (pipeline?.in && pipeline.in?.dimension !== "[value]") {
      const query = toBlock?.reqParams?.queries?.find(
        (q) => q.id === pipeline.in?.queryId,
      );
      if (query) {
        const dbCol = getDbColByDsColIdAndQuery(pipeline.in?.dimension, query);
        if (dbCol) {
          return dbCol?.dataType;
        }
      }
    }
    return "number";
  }, [toBlock, pipeline?.in]);
  const options = useMemo(() => {
    if (outDataType === inDataType) {
      return filter
        .getDefaultOperators(outDataType)
        .map((item) => {
          return { value: item.type, label: filter.getSignByType(item.type) };
        })
        .filter(
          (item) => !["contain", "between", "notContain"].includes(item.value),
        );
    }
    return [
      {
        value: "equal",
        label: "=",
      },
      {
        value: "notEqual",
        label: "<>",
      },
    ];
  }, [outDataType, inDataType]);
  const handleSelect = (value: string) => {
    onUpdateLine({ ...pipeline, in: { ...pipeline.in, operator: value } });
  };
  return (
    <div className={styles.container}>
      <div className={styles.line}></div>
      <When
        condition={
          currentBlock?.type !== BlockType.filter &&
          currentBlock?.type !== BlockType.timeFilter &&
          currentBlock?.type !== BlockType.variable &&
          isChartTarget &&
          !isFlowTarget
        }
      >
        <Select
          size={"small"}
          onSelect={(v) => handleSelect(v)}
          className={styles.operator}
          value={pipeline.in?.operator}
        >
          {options.map((item) => {
            return (
              <Select.Option key={item.value} value={item.value}>
                <Tip text={i18n.text("filter.operator." + item.value)}>
                  {item.label}
                </Tip>
              </Select.Option>
            );
          })}
        </Select>
      </When>
    </div>
  );
};

export default ArrowLine;

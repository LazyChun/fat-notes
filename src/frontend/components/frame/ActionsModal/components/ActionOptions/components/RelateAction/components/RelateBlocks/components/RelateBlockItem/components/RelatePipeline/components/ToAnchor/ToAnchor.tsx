import React, { useEffect, useMemo } from "react";
import styles from "./ToAnchor.less";
import { useI18n, useFuncs } from "hooks";
import { Cascader, Input } from "antd";
import { useAppSelector } from "reducers/store";
import { Tip } from "components";
import { block } from "utils";
import { When } from "react-if";

interface ToAnchorProps {
  pipeline: Block.Pipeline;
  onUpdateLine: (line: Block.Pipeline) => void;
  onCommitLine?: (line: Block.Pipeline) => void;
  fallbackBlockId?: string;
  fallbackBlockType?: string;
}

const ToAnchor = (props: ToAnchorProps) => {
  const { pipeline, onUpdateLine, onCommitLine, fallbackBlockId, fallbackBlockType } =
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
  // 数据源
  const queries = toBlock?.reqParams?.queries?.filter(
    (q) => q.type === "query",
  );
  const dsItems = useAppSelector((state) => state.ds.sources);
  const { dimensions } = useFuncs({ queries });
  // 拼接下拉选项
  const options = useMemo(() => {
    if (!isChartTarget) {
      return [];
    }
    const queries = toBlock?.reqParams?.queries?.filter(
      (q) => q.type === "query",
    );
    return (queries || []).map((q) => {
      const dsItem = dsItems?.find((dsItem) => dsItem.id === q?.dbSource);
      const dsTable = dsItem?.tables?.find(
        (t) => t.id === q?.dataConfig?.dsTableId,
      );
      const queryDimensions = dimensions.filter((d) => d?.queryId === q.id);
      const childOptions = queryDimensions?.map((dimension) => {
        const col = dsTable.columns?.find(
          (item) => item.id === dimension.dsColumnId,
        );
        return {
          value: dimension?.dsColumnId,
          label: col?.name,
        };
      });
      return {
        value: q.id,
        label: q.refId,
        children: [
          {
            label: i18n.text("action.relate.line.metricValue"),
            value: "[value]",
          },
        ].concat(childOptions),
      };
    });
  }, [toBlock, isChartTarget]);
  const value = useMemo(() => {
    const pIn = pipeline.in;
    if (pIn?.queryId && pIn?.dimension) {
      return [pIn.queryId, pIn.dimension];
    }
    return undefined;
  }, [pipeline]);

  const canCustomInDimension = useMemo(() => {
    return !isChartTarget && !isFlowTarget;
  }, [isChartTarget, isFlowTarget]);

  // Flow 的入参是变量名。旧数据可能还指着别的卡片，或维度仍是 [value]
  useEffect(() => {
    if (!isFlowTarget) return;
    const targetId = block.resolveRelateTargetId(
      fallbackBlockId,
      pipeline?.in?.blockId,
    );
    const current = String(pipeline?.in?.dimension || "").trim();
    const nextName = block.isCustomFlowRelateVarName(current)
      ? current
      : block.suggestFlowRelateVarName(pipeline?.out?.dimension);
    const blockMismatch = Boolean(targetId) && pipeline?.in?.blockId !== targetId;
    if (!blockMismatch && current === nextName) return;
    const nextLine: Block.Pipeline = {
      ...pipeline,
      in: {
        ...pipeline?.in,
        blockId: targetId,
        dimension: nextName,
      },
    };
    if (onCommitLine) {
      onCommitLine(nextLine);
      return;
    }
    onUpdateLine(nextLine);
  }, [fallbackBlockId, isFlowTarget, onCommitLine, onUpdateLine, pipeline]);

  useEffect(() => {
    if (!canCustomInDimension) return;
    const current = String(pipeline?.in?.dimension || "").trim();
    const targetId = block.resolveRelateTargetId(
      fallbackBlockId,
      pipeline?.in?.blockId,
    );
    const blockMismatch =
      Boolean(targetId) && pipeline?.in?.blockId !== targetId;
    if (current !== "[value]" && !blockMismatch) return;
    const nextLine: Block.Pipeline = {
      ...pipeline,
      in: {
        ...pipeline?.in,
        blockId: targetId || pipeline?.in?.blockId,
        dimension: current === "[value]" || !current ? "value" : current,
      },
    };
    if (onCommitLine) {
      onCommitLine(nextLine);
      return;
    }
    onUpdateLine(nextLine);
  }, [
    canCustomInDimension,
    fallbackBlockId,
    onCommitLine,
    onUpdateLine,
    pipeline,
  ]);

  // 更新连接对象
  const handleChange = (v: string[]) => {
    if (v.length > 1) {
      onUpdateLine({
        ...pipeline,
        in: { ...pipeline?.in, queryId: v[0], dimension: v[1] },
      });
    }
  };

  const handleVarKeyChange = (v: string) => {
    onUpdateLine({
      ...pipeline,
      in: { ...pipeline?.in, dimension: v },
    });
  };

  // 选项是否包含值
  const valueInOptions = useMemo(() => {
    const parent = options.find((item) => item.value === value?.[0]);
    if (parent) {
      const child = parent.children?.find((item) => item.value === value?.[1]);
      if (child) {
        return true;
      }
    }
    return false;
  }, [value, options]);

  return (
    <div className={styles.container}>
      <div className={styles.text}>{i18n.text("action.relate.line.in")}</div>
      <When condition={isFlowTarget}>
        <Input
          size="small"
          className={styles.textSelector}
          value={pipeline?.in?.dimension || pipeline?.out?.dimension || ""}
          onChange={(e) => handleVarKeyChange(e.target.value)}
          onBlur={(e) => {
            const name = e.target.value;
            onCommitLine?.({
              ...pipeline,
              in: {
                ...pipeline?.in,
                blockId: block.resolveRelateTargetId(
                  fallbackBlockId,
                  pipeline?.in?.blockId,
                ),
                dimension: name,
              },
            });
          }}
        />
      </When>
      <When condition={!isFlowTarget && isChartTarget}>
        <Cascader
          placeholder={i18n.text("action.relate.line.in.placeholder")}
          size="small"
          value={value}
          displayRender={
            valueInOptions
              ? undefined
              : () => (
                  <Tip text={i18n.text("action.dimension.delete.hint")}>
                    <div>--</div>
                  </Tip>
                )
          }
          className={styles.selector}
          onChange={(v: string[]) => handleChange(v)}
          options={options}
          expandTrigger={"hover"}
        ></Cascader>
      </When>
      <When condition={!isFlowTarget && !isChartTarget}>
        <Input
          size="small"
          className={styles.textSelector}
          value={
            pipeline?.in?.dimension === "[value]"
              ? "value"
              : pipeline?.in?.dimension || ""
          }
          onChange={(e) => handleVarKeyChange(e.target.value)}
          onBlur={(e) => {
            const name = e.target.value.trim() || "value";
            onCommitLine?.({
              ...pipeline,
              in: {
                ...pipeline?.in,
                blockId: block.resolveRelateTargetId(
                  fallbackBlockId,
                  pipeline?.in?.blockId,
                ),
                dimension: name,
              },
            });
          }}
        />
      </When>
    </div>
  );
};

export default ToAnchor;

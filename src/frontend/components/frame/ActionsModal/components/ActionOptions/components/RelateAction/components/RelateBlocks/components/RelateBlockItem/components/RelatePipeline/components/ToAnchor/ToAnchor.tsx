import React, { useEffect, useMemo } from "react";
import styles from "./ToAnchor.less";
import { useI18n, useFuncs } from "hooks";
import { Cascader, Input } from "antd";
import { useAppSelector } from "reducers/store";
import { Tip } from "components";
import { block } from "utils";
import { When } from "react-if";
import { EllipsisText } from "components";

interface ToAnchorProps {
  pipeline: Block.Pipeline;
  onUpdateLine: (line: Block.Pipeline) => void;
}

const ToAnchor = (props: ToAnchorProps) => {
  const { pipeline, onUpdateLine } = props;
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
    return currentBoard?.blocks?.find((w) => w.id === pipeline?.in?.blockId);
  }, [currentBoard, pipeline]);
  // 数据源
  const queries = toBlock?.reqParams?.queries?.filter(
    (q) => q.type === "query",
  );
  const dsItems = useAppSelector((state) => state.ds.sources);
  const { dimensions } = useFuncs({ queries });
  // 拼接下拉选项
  const options = useMemo(() => {
    if (!block.isChartBlock(toBlock.type)) {
      return [];
    }
    const queries = toBlock?.reqParams?.queries?.filter(
      (q) => q.type === "query",
    );
    return queries.map((q) => {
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
  }, [toBlock]);
  const value = useMemo(() => {
    const pIn = pipeline.in;
    if (pIn?.queryId && pIn?.dimension) {
      return [pIn.queryId, pIn.dimension];
    }
    return undefined;
  }, [pipeline]);

  const canCustomInDimension = useMemo(() => {
    if (block.isChartBlock(toBlock?.type || "")) return false;
    return pipeline?.out?.dimension === "value";
  }, [pipeline?.out?.dimension, toBlock?.type]);

  useEffect(() => {
    if (!canCustomInDimension) return;
    const current = String(pipeline?.in?.dimension || "").trim();
    const fallback = String(pipeline?.out?.dimension || "").trim();
    if ((!current || current === "[value]") && fallback) {
      onUpdateLine({
        ...pipeline,
        in: { ...pipeline?.in, dimension: fallback },
      });
    }
  }, [canCustomInDimension, onUpdateLine, pipeline]);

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
      <When condition={block.isChartBlock(toBlock.type)}>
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
      <When condition={!block.isChartBlock(toBlock.type)}>
        <div className={canCustomInDimension ? undefined : styles.textSelector}>
          <When condition={canCustomInDimension}>
            <Input
              size="small"
              className={styles.textSelector}
              value={pipeline?.in?.dimension || pipeline?.out?.dimension || ""}
              onChange={(e) => handleVarKeyChange(e.target.value)}
            />
          </When>
          <When condition={!canCustomInDimension}>
            <EllipsisText>
              <span style={{ color: "#1890ff" }}>
                {i18n.text("action.relate.in.dimension.var", {
                  varKey: pipeline.in?.dimension || "--",
                })}
              </span>
            </EllipsisText>
          </When>
        </div>
      </When>
    </div>
  );
};

export default ToAnchor;

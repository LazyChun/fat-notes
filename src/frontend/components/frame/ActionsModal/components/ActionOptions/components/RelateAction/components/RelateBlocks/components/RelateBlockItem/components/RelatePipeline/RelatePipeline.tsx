import React, { useCallback, useEffect } from "react";
import styles from "./RelatePipeline.less";
import { FromAnchor, ToAnchor, ArrowLine, LineOperations } from "./components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onEditLines } from "reducers/block/blockActionSlice";
import { useSafeState } from "ahooks";

interface RelatePipelineProps {
  pipeline: Block.Pipeline;
  isLastOne: boolean;
  dimensions: Block.FuncLabelPlus[];
  isSingle: boolean;
  lineOption?: Action.LinkLineOption;
}

const RelatePipeline = (props: RelatePipelineProps) => {
  const { pipeline, isLastOne, dimensions, isSingle, lineOption } = props;
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const dispatch = useAppDispatch();
  const lines = currentBlock?.lines || [];
  const [line, setLine] = useSafeState<Block.Pipeline>(pipeline);
  // 连接组件改了之后，本地管道还指着旧卡片时，跟着选中的目标走
  const targetBlockId = lineOption?.blockId || "";
  useEffect(() => {
    if (!targetBlockId || line?.in?.blockId === targetBlockId) return;
    setLine({
      ...line,
      linkLineId: pipeline.linkLineId,
      in: { ...line.in, blockId: targetBlockId },
    });
  }, [targetBlockId, pipeline.linkLineId]);
  const withSelectedTarget = useCallback(
    (next: Block.Pipeline) => {
      if (!targetBlockId || next.in?.blockId === targetBlockId) return next;
      return {
        ...next,
        in: { ...next.in, blockId: targetBlockId },
      };
    },
    [targetBlockId],
  );
  const commitLine = useCallback(
    (next: Block.Pipeline) => {
      const saved = withSelectedTarget(next);
      setLine(saved);
      dispatch(
        onEditLines({
          lines: lines.map((item) => {
            if (item.id === saved.id) {
              return { ...saved };
            }
            return item;
          }),
        }),
      );
    },
    [dispatch, lines, setLine, withSelectedTarget],
  );
  const handleEditPipeline = () => {
    const saved = withSelectedTarget(line);
    if (saved && $.toKey(saved) !== $.toKey(pipeline))
      dispatch(
        onEditLines({
          lines: lines.map((item) => {
            if (item.id === saved.id) {
              return { ...saved };
            }
            return item;
          }),
        })
      );
  };
  return (
    <div onMouseLeave={() => handleEditPipeline()} className={styles.container}>
      <FromAnchor
        dimensions={dimensions}
        pipeline={line}
        onUpdateLine={setLine}
      />
      <ArrowLine
        pipeline={line}
        dimensions={dimensions}
        onUpdateLine={setLine}
        fallbackBlockId={lineOption?.blockId}
        fallbackBlockType={lineOption?.blockType}
      />
      <ToAnchor
        pipeline={line}
        onUpdateLine={setLine}
        onCommitLine={commitLine}
        fallbackBlockId={lineOption?.blockId}
        fallbackBlockType={lineOption?.blockType}
      />
      <LineOperations
        pipeline={line}
        isSingle={isSingle}
        isLastOne={isLastOne}
        fallbackBlockId={lineOption?.blockId}
        fallbackBlockType={lineOption?.blockType}
      />
    </div>
  );
};

export default RelatePipeline;

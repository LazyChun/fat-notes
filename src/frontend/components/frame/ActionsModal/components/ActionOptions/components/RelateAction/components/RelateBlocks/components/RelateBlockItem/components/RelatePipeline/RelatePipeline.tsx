import React, { useCallback } from "react";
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
  const commitLine = useCallback(
    (next: Block.Pipeline) => {
      setLine(next);
      dispatch(
        onEditLines({
          lines: lines.map((item) => {
            if (item.id === next.id) {
              return { ...next };
            }
            return item;
          }),
        }),
      );
    },
    [dispatch, lines, setLine],
  );
  const handleEditPipeline = () => {
    if (line && $.toKey(line) !== $.toKey(pipeline))
      dispatch(
        onEditLines({
          lines: lines.map((item) => {
            if (item.id === line.id) {
              return { ...line };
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

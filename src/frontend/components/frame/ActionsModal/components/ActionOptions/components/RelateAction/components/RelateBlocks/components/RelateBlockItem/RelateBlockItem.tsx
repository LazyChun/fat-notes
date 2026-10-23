import React, { useMemo } from "react";
import styles from "./RelateBlockItem.less";
import { BlockSelector, RelatePipeline } from "./components";
import { useAppSelector } from "reducers/store";
import { useFuncs } from "hooks";
import { BlockType } from "enums";

interface RelateBlockItemProps {
  lineOption: Action.LinkLineOption;
  action: Block.Action;
  options: Action.LinkLineOption[];
  onUpdateRelate: (
    key: keyof Block.RelatePayload,
    value: string | string[]
  ) => void;
}

// 连接组件单项
const RelateBlockItem = (props: RelateBlockItemProps) => {
  const { lineOption, options, onUpdateRelate, action } = props;
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const queries = currentBlock.reqParams.queries;
  const timeFilter = currentBlock?.type === BlockType.timeFilter;
  const { dimensions } = useFuncs({ queries });
  const pipelines = currentBlock.lines || [];
  const lines = useMemo(() => {
    return pipelines.filter(
      (item) =>
        item.actionId === action.id && item.linkLineId === lineOption.linkLineId
    );
  }, [pipelines, lineOption, action]);

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <BlockSelector
          action={action}
          lineOptions={options}
          lineOption={lineOption}
          onUpdateRelate={onUpdateRelate}
        />
        {timeFilter ? null : (
          <div className={styles.pipelines}>
            {lines.map((item, index) => {
              return (
                <RelatePipeline
                  key={item.id + index}
                  pipeline={item}
                  isSingle={lines?.length === 1}
                  dimensions={dimensions}
                  isLastOne={index === lines.length - 1}
                  lineOption={lineOption}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default RelateBlockItem;

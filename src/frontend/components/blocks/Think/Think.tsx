import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./Think.less";
import { BlockFrame } from "../";
import { BlockFlow, ChartEmpty } from "components";
import { onUpdateBlock, onSaveBoard } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n, useBlockEvents, useTriggerBlockActions } from "hooks";
import { BlockContext } from "contexts";
import { block } from "utils";

interface ThinkProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Think = (props: ThinkProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { boardId } = useContext(BlockContext);
  const { toEItems } = useBlockEvents({ bConfig: item });
  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });
  const inputs = useMemo(() => {
    return block.buildFlowRelateInputs(toEItems);
  }, [toEItems]);

  const think = item.options?.think;
  const thinkFlow = think?.thinkFlow;
  const handleUpdateFlow = (newFlow: LogicFlow.Flow) => {
    const newWidget: Block.Item = {
      ...item,
      options: {
        ...item.options,
        think: {
          ...think,
          thinkFlow: newFlow,
        },
      },
    };
    if (inConfig) {
      dispatch(
        onUpdateEditBlock({
          path: "options.think",
          value: newWidget.options.think,
        }),
      );
    } else {
      dispatch(onUpdateBlock(newWidget));
    }
  };

  const handleSaveBoard = async () => {
    return dispatch(onSaveBoard({ id: boardId }));
  };

  // 流程跑完后，把结束节点输出变量交给联动事件
  const handleUpdateOutputs = (outputs: Record<string, unknown>) => {
    if (item.lines?.find((line) => line.out.blockId === item.id)) {
      handleTrigger(
        "output",
        undefined,
        block.pickFlowEndOutputDimensions(item, outputs),
      );
    }
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty loading={false} empty={!thinkFlow}>
          <BlockFlow
            flow={thinkFlow}
            i18n={i18n}
            categoriesSort={[
              "think",
              "logic",
              "flow",
              "inAndOut",
              "data",
              "spider",
              "basic",
              "msg",
              "static",
              "screen",
              "mouse",
              "keyboard",
              "browser",
              "clipboard",
              "media",
              "system",
            ]}
            onSaveFlow={handleSaveBoard}
            showToolbar={think?.toolbar?.show}
            flowToolbar={think?.toolbar}
            flowStyle={think?.flowStyle}
            onUpdateFlow={handleUpdateFlow}
            inputs={inputs}
            autoRun={true}
            onEndOutput={(output) => {
              handleUpdateOutputs(output.outputs);
            }}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default Think;

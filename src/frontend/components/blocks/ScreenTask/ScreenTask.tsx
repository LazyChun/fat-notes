import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./ScreenTask.less";
import { BlockFrame } from "../";
import { BlockFlow, ChartEmpty } from "components";
import { onSaveBoard, onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { BlockContext } from "contexts";

interface ScreenTaskProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 屏幕任务
const ScreenTask = (props: ScreenTaskProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { boardId } = useContext(BlockContext);
  const screenTask = item.options?.screenTask;
  const screenFlow = screenTask?.screenFlow;
  const handleUpdateFlow = (newFlow: LogicFlow.Flow) => {
    const newWidget: Block.Item = {
      ...item,
      options: {
        ...item.options,
        screenTask: {
          ...screenTask,
          screenFlow: newFlow,
        },
      },
    };
    if (inConfig) {
      dispatch(
        onUpdateEditBlock({
          path: "properties.screenTask",
          value: newWidget.options.screenTask,
        }),
      );
    } else {
      dispatch(onUpdateBlock(newWidget));
    }
  };

  const handleSaveBoard = async () => {
    return dispatch(onSaveBoard({ id: boardId }));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty loading={false} empty={!screenFlow}>
          <BlockFlow
            flow={screenFlow}
            i18n={i18n}
            categoriesSort={[
              "screen",
              "mouse",
              "keyboard",
              "browser",
              "clipboard",
              "media",
              "system",
            ]}
            onSaveFlow={handleSaveBoard}
            showToolbar={screenTask?.toolbar?.show}
            flowToolbar={screenTask?.toolbar}
            flowStyle={screenTask?.flowStyle}
            onUpdateFlow={handleUpdateFlow}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default ScreenTask;

import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./EtlDag.less";
import { BlockFrame } from "../";
import { BlockFlow, ChartEmpty } from "components";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { onSaveBoard } from "reducers/board/boardSlice";
import { BlockContext } from "contexts";

interface EtlDagProps {
  item: Block.Item;
  inConfig?: boolean;
}

// etl流程图
const EtlDag = (props: EtlDagProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const etlDag = item.options?.etlDag;
  const etlFlow = etlDag?.etlFlow;
  const handleUpdateFlow = (newFlow: LogicFlow.Flow) => {
    const newWidget: Block.Item = {
      ...item,
      options: {
        ...item.options,
        etlDag: {
          ...etlDag,
          etlFlow: newFlow,
        },
      },
    };
    if (inConfig) {
      dispatch(
        onUpdateEditBlock({
          path: "properties.etlDag",
          value: newWidget.options.etlDag,
        }),
      );
    } else {
      dispatch(onUpdateBlock(newWidget));
    }
  };

  const { boardId } = useContext(BlockContext);

  const handleSaveBoard = async () => {
    return dispatch(onSaveBoard({ id: boardId }));
  };
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty loading={!etlFlow} empty={false}>
          <BlockFlow
            flow={etlFlow}
            i18n={i18n}
            categoriesSort={[
              "logic",
              "flow",
              "inAndOut",
              "spider",
              "data",
              "basic",
              "msg",
              "screen",
              "mouse",
              "keyboard",
              "browser",
              "clipboard",
              "media",
              "system",
            ]}
            onSaveFlow={handleSaveBoard}
            showToolbar={etlDag?.toolbar?.show}
            flowToolbar={etlDag?.toolbar}
            flowStyle={etlDag?.flowStyle}
            onUpdateFlow={handleUpdateFlow}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default EtlDag;

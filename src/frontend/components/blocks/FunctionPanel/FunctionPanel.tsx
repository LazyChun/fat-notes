import React from "react";
import styles from "./FunctionPanel.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { BuildBtn } from "./components";
import { block } from "utils";

interface FunctionPanelProps {
  item: Block.Item;
  inConfig?: boolean;
}

const FunctionPanel = (props: FunctionPanelProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  const handleUpdateWBox = (wBox: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        functionPanel: { ...item?.options?.functionPanel, box: wBox },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {!inConfig && <BuildBtn item={item} />}
        <div className={classNames(styles.widgetsWrap)}>
          <BlocksBox
            cols={item.layout?.w || 24}
            boardId={item.boardId}
            blockId={item.id}
            wBox={item.options?.functionPanel?.box}
            onUpdateWBox={handleUpdateWBox}
            canDropType={(type) => !block.isPluginBlock(type)}
          />
        </div>
      </div>
    </BlockFrame>
  );
};

export default FunctionPanel;

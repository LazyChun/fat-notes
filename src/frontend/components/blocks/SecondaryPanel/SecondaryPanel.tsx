import React from "react";
import styles from "./SecondaryPanel.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { block } from "utils";

interface SecondaryPanelProps {
  item: Block.Item;
  inConfig?: boolean;
}

const SecondaryPanel = (props: SecondaryPanelProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  const handleUpdateWBox = (wBox: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        secondaryPanel: { ...item?.options?.secondaryPanel, box: wBox },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlocksBox
          cols={24}
          boardId={item.boardId}
          blockId={item.id}
          wBox={item.options?.secondaryPanel?.box}
          onUpdateWBox={handleUpdateWBox}
          canDropType={(type) => !block.isPluginBlock(type)}
        />
      </div>
    </BlockFrame>
  );
};

export default SecondaryPanel;

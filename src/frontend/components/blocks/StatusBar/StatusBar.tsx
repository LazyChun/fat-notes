import React from "react";
import styles from "./StatusBar.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { block } from "utils";

interface StatusBarProps {
  item: Block.Item;
  inConfig?: boolean;
}

const StatusBar = (props: StatusBarProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  const handleUpdateWBox = (wBox: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        statusBar: { ...item?.options?.statusBar, box: wBox },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig} hideName={true}>
      <div className={classNames(styles.container)}>
        <BlocksBox
          cols={24}
          boardId={item.boardId}
          blockId={item.id}
          wBox={item.options?.statusBar?.box}
          onUpdateWBox={handleUpdateWBox}
          canDropType={(type) => !block.isPluginBlock(type)}
        />
      </div>
    </BlockFrame>
  );
};

export default StatusBar;

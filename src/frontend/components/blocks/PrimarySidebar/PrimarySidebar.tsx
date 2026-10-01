import React from "react";
import styles from "./PrimarySidebar.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { block } from "utils";

interface PrimarySidebarProps {
  item: Block.Item;
  inConfig?: boolean;
}

const PrimarySidebar = (props: PrimarySidebarProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  const handleUpdateBox = (box: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        primarySidebar: { ...item?.options?.primarySidebar, box },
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
          box={item.options?.primarySidebar?.box}
          onUpdateBox={handleUpdateBox}
          canDropType={(type) => !block.isPluginBlock(type)}
        />
      </div>
    </BlockFrame>
  );
};

export default PrimarySidebar;

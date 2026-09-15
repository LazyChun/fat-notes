/**
 * 块面板卡片，用于嵌套子组件
 *
 * @author AgentCode
 * @date 2026-09-15
 */
import React from "react";
import styles from "./BlockPanel.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";

interface BlockPanelProps {
  item: Block.Item;
  inConfig?: boolean;
}

/**
 * 渲染可嵌套子卡片的块面板 - AgentCode
 */
const BlockPanel: React.FC<BlockPanelProps> = (props) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  /**
   * 同步子组件容器布局 - AgentCode
   */
  const handleUpdateWBox = (wBox: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        panel: { ...item?.options?.panel, box: wBox },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlocksBox
          cols={item.layout?.w || 24}
          boardId={item.boardId}
          blockId={item.id}
          wBox={item.options?.panel?.box}
          onUpdateWBox={handleUpdateWBox}
        />
      </div>
    </BlockFrame>
  );
};

export default BlockPanel;

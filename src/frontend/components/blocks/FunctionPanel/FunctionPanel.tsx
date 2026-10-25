import React from "react";
import styles from "./FunctionPanel.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { BuildBtn, SearchMatchBtn } from "./components";
import { block } from "utils";
import ExportDirField from "../../frame/ExtensionsPage/components/ExportDirField/ExportDirField";

interface FunctionPanelProps {
  item: Block.Item;
  inConfig?: boolean;
}

const FunctionPanel = (props: FunctionPanelProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();

  const handleUpdateBox = (box: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        functionPanel: { ...item?.options?.functionPanel, box },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {!inConfig && (
          <div className={styles.toolbar}>
            <ExportDirField
              className={styles.exportDir}
              extensionType="func"
              extensionId={item.id}
            />
            <div className={styles.actionRow}>
              <SearchMatchBtn item={item} />
              <BuildBtn item={item} />
            </div>
          </div>
        )}
        <div className={classNames(styles.widgetsWrap)}>
          <BlocksBox
            cols={item.layout?.w || 24}
            boardId={item.boardId}
            blockId={item.id}
            box={item.options?.functionPanel?.box}
            onUpdateBox={handleUpdateBox}
            canDropType={(type) => !block.isPluginBlock(type)}
          />
        </div>
      </div>
    </BlockFrame>
  );
};

export default FunctionPanel;

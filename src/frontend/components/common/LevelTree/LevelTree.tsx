import React, { Key } from "react";
import styles from "./LevelTree.less";
import { Tree } from "antd";
import type { GetProps, TreeDataNode } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { BasicDataNode, DataNode, EventDataNode } from "antd/es/tree";
import classNames from "classnames";

type DirectoryTreeProps = GetProps<typeof Tree.DirectoryTree>;
const { DirectoryTree } = Tree;

export type NodeDragEventParams<
  TreeDataType extends BasicDataNode = DataNode,
  T = HTMLDivElement,
> = {
  event: React.DragEvent<T>;
  node: EventDataNode<TreeDataType>;
};

interface LevelProps<TreeDataType> {
  // 是否可拖拽
  draggable?: boolean;
  treeData?: TreeDataType[];
  onDrop?: (
    info: NodeDragEventParams<TreeDataType> & {
      dragNode: EventDataNode<TreeDataType>;
      dragNodesKeys: Key[];
      dropPosition: number;
      dropToGap: boolean;
    },
  ) => void;
  showLine?: boolean;
  // 激活的选项key
  activeKey?: string;
  onSelect?: (
    selectedKeys: Key[],
    info: {
      event: "select";
      selected: boolean;
      node: EventDataNode<TreeDataType>;
      selectedNodes: TreeDataType[];
      nativeEvent: MouseEvent;
    },
  ) => void;
  // 展开的keys
  expandedKeys?: Key[];
  onRightClick?: (info: {
    event: React.MouseEvent;
    node: EventDataNode<TreeDataType>;
  }) => void;
  onExpand?: (
    expandedKeys: Key[],
    info: {
      node: EventDataNode<TreeDataType>;
      expanded: boolean;
      nativeEvent: MouseEvent;
    },
  ) => void;
}

// 层级树
const LevelTree = <T extends FatNode.DataNode>(props: LevelProps<T>) => {
  const {
    treeData,
    onDrop,
    onSelect,
    activeKey,
    onExpand,
    expandedKeys,
    showLine,
    draggable = true,
    onRightClick,
  } = props;

  return (
    <div className={styles.container}>
      <DirectoryTree
        multiple
        draggable={draggable}
        showLine={showLine}
        showIcon={false}
        motion={false}
        switcherIcon={(item) => {
          return item.expanded ? (
            <Icon
              size={16}
              className={classNames({ [styles.whiteIcon]: item.selected })}
              type={IconType.CHEVRON_DOWN}
            />
          ) : (
            <Icon
              size={16}
              className={classNames({ [styles.whiteIcon]: item.selected })}
              type={IconType.CHEVRON_RIGHT}
            />
          );
        }}
        //defaultExpandAll={expandedKeys === undefined}
        onDrop={onDrop}
        expandedKeys={expandedKeys}
        onSelect={onSelect}
        selectedKeys={[activeKey]}
        onExpand={onExpand}
        onRightClick={
          onRightClick as DirectoryTreeProps["onRightClick"]
        }
        treeData={treeData}
      />
    </div>
  );
};

export default LevelTree;

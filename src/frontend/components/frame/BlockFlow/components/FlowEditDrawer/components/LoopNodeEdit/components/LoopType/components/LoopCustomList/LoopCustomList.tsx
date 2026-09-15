import React, { useEffect } from "react";
import styles from "./LoopCustomList.less";
import { LoopCustomItem } from "./components";
import { useFlowNode } from "hooks";
import { isEmpty } from "lodash";

interface LoopCustomListProps {
  vars: LogicFlow.VarItem[];
  node: LogicFlow.LoopNode;
  onExpand: (e: boolean) => void;
}

const LoopCustomList = (props: LoopCustomListProps) => {
  const { vars, node, onExpand } = props;
  const { onUpdateNode } = useFlowNode<LogicFlow.LoopNode>();

  // 删除循环项
  const handleDelete = (itemId: string) => {
    onUpdateNode({
      ...node,
      customLoopItems:
        node.customLoopItems?.filter((item) => item.id !== itemId) || [],
    });
  };

  // 更新循环项
  const handleUpdate = (updatedItem: LogicFlow.LoopItem) => {
    onUpdateNode({
      ...node,
      customLoopItems:
        node.customLoopItems?.map((item) =>
          item.id === updatedItem.id ? updatedItem : item,
        ) || [],
    });
  };
  useEffect(() => {
    if (isEmpty(node.customLoopItems)) {
      onExpand(false);
    }
  }, [node.customLoopItems.length]);
  if (isEmpty(node.customLoopItems)) {
    return null;
  }
  return (
    <div className={styles.container}>
      <div className={styles.customList}>
        {(node.customLoopItems || []).map((item) => {
          return (
            <LoopCustomItem
              key={item.id}
              loopItem={item}
              vars={vars}
              onDelete={handleDelete}
              onUpdate={handleUpdate}
            />
          );
        })}
      </div>
    </div>
  );
};

export default LoopCustomList;

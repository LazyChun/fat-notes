import React, { useMemo } from "react";
import styles from "./IfCondition.less";
import { IfConditionItem } from "./components";
import { Select, Tag } from "antd";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import { HolderOutlined, PlusOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { When } from "react-if";

interface IfConditionProps {
  vars: LogicFlow.VarItem[];
  preNodes: LogicFlow.Node[];
  condition: LogicFlow.IfCondition;
  index: number;
  isFirst: boolean;
  conditionCount: number;
  onUpdate: (condition: LogicFlow.IfCondition) => void;
  onDelete: (conditionId: string) => void;
}

const IfCondition = (props: IfConditionProps) => {
  const {
    vars,
    preNodes,
    condition,
    index,
    isFirst,
    conditionCount,
    onUpdate,
    onDelete,
  } = props;
  const i18n = useI18n();

  // 拖拽排序配置
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: condition.id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 999 : "auto",
    opacity: isDragging ? 0.8 : 1,
  };

  // 获取条件名称
  const conditionName = useMemo(() => {
    if (isFirst) {
      return i18n.text("block.flow.node.config.if.ifName");
    }
    return i18n.text("block.flow.node.config.if.elseIfName");
  }, [isFirst, i18n.locale]);

  // 新增条件项
  const handleAddItem = () => {
    const newItem: LogicFlow.IfConditionItem = {
      id: basic.uuid(),
      operation: "equal",
    };
    onUpdate({
      ...condition,
      items: [...(condition.items || []), newItem],
    });
  };

  // 更新条件项
  const handleUpdateItem = (item: LogicFlow.IfConditionItem) => {
    const items = (condition.items || []).map((i) =>
      i.id === item.id ? item : i
    );
    onUpdate({ ...condition, items });
  };

  // 删除条件项
  const handleDeleteItem = (itemId: string) => {
    const items = (condition.items || []).filter((i) => i.id !== itemId);
    if (items.length === 0) {
      // 如果没有条件项了，删除整个条件
      onDelete(condition.id);
    } else {
      onUpdate({ ...condition, items });
    }
  };

  // 更新逻辑操作符
  const handleUpdateLogicOperation = (logicOperation: string) => {
    onUpdate({ ...condition, logicOperation });
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <HolderOutlined
            className={styles.dragIcon}
            {...attributes}
            {...listeners}
          />
          <span className={styles.conditionName}>{conditionName}</span>
          <Tag className={styles.priorityTag}>
            {i18n
              .text("block.flow.node.config.if.codition.rank")
              .replace("{index}", String(index + 1))}
          </Tag>
        </div>
        {conditionCount > 1 && (
          <Icon
            size={16}
            button
            type={IconType.REMOVE}
            onClick={() => onDelete(condition.id)}
          />
        )}
      </div>
      <div className={styles.content}>
        <When condition={condition.items.length > 1}>
          <div className={styles.logicOperator}>
            <div className={styles.logicSelectWrapper}>
              <Select
                size="small"
                value={condition.logicOperation}
                onChange={handleUpdateLogicOperation}
                options={[
                  {
                    label: i18n.text(
                      "block.flow.node.config.if.logicOperation.and"
                    ),
                    value: "and",
                  },
                  {
                    label: i18n.text(
                      "block.flow.node.config.if.logicOperation.or"
                    ),
                    value: "or",
                  },
                ]}
                className={styles.logicSelect}
              />
            </div>

            <div className={styles.bracket}>
              <div className={styles.bracketBottom}></div>
            </div>
          </div>
        </When>

        <div className={styles.itemsContent}>
          {(condition.items || []).map((item, itemIndex) => (
            <div key={item.id} className={styles.itemRow}>
              <IfConditionItem
                vars={vars}
                preNodes={preNodes}
                item={item}
                showLogicOperator={itemIndex > 0}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
              />
            </div>
          ))}
        </div>
      </div>
      <div className={styles.addItem} onClick={handleAddItem}>
        <PlusOutlined />
        <span>{i18n.text("block.flow.node.config.if.codition.item.add")}</span>
      </div>
    </div>
  );
};

export default IfCondition;

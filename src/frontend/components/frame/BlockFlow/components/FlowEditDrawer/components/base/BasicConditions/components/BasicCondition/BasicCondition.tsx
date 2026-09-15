import React, { useState, useRef, useEffect, ReactNode } from "react";
import styles from "./BasicCondition.less";
import { BasicConditionItem } from "./components";
import { Input, Select, Tag } from "antd";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import { HolderOutlined, PlusOutlined } from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { When } from "react-if";

interface BasicConditionProps {
  vars: LogicFlow.VarItem[];
  condition: LogicFlow.DsCondition;
  index: number;
  conditionCount: number;
  onUpdate: (condition: LogicFlow.DsCondition) => void;
  onDelete: (conditionId: string) => void;
  renderConditionValue?: (
    conditionValue: string,
    onChange: (value: string) => void
  ) => ReactNode;
}

const BasicCondition = (props: BasicConditionProps) => {
  const {
    vars,
    condition,
    index,
    conditionCount,
    onUpdate,
    onDelete,
    renderConditionValue,
  } = props;
  const i18n = useI18n();
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(condition?.name || "");
  const inputRef = useRef<any>(null);

  // 聚焦输入框
  useEffect(() => {
    if (isEditingName && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingName]);

  // 双击编辑名称
  const handleDoubleClickName = () => {
    setEditName(condition?.name || "");
    setIsEditingName(true);
  };

  // 保存名称
  const handleSaveName = () => {
    setIsEditingName(false);
    if (editName.trim() && editName !== condition?.name) {
      onUpdate({ ...condition, name: editName.trim() });
    }
  };

  // 按键处理
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSaveName();
    } else if (e.key === "Escape") {
      setIsEditingName(false);
      setEditName(condition?.name || "");
    }
  };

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
          {isEditingName ? (
            <Input
              ref={inputRef}
              size="small"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleSaveName}
              onKeyDown={handleKeyDown}
              className={styles.conditionNameInput}
            />
          ) : (
            <span
              className={styles.conditionName}
              onDoubleClick={handleDoubleClickName}
              title={i18n.text("common.doubleClick.edit")}
            >
              {condition?.name || "--"}
            </span>
          )}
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
              <BasicConditionItem
                vars={vars}
                item={item}
                showLogicOperator={itemIndex > 0}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
                renderConditionValue={renderConditionValue}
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

export default BasicCondition;

import React, { ReactNode } from "react";
import styles from "./BasicConditionItem.less";
import { ConditionOperation } from "./components";
import { EasyVarInput, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Else, If, Then } from "react-if";

interface BasicConditionItemProps {
  vars: LogicFlow.VarItem[];
  item: LogicFlow.IfConditionItem;
  showLogicOperator: boolean;
  onUpdate: (item: LogicFlow.IfConditionItem) => void;
  onDelete: (itemId: string) => void;
  // 自定义渲染条件值
  renderConditionValue?: (
    conditionValue: string,
    onChange: (value: string) => void
  ) => ReactNode;
}

const BasicConditionItem = (props: BasicConditionItemProps) => {
  const { vars, item, onUpdate, onDelete, renderConditionValue } = props;
  const i18n = useI18n();
  // 更新操作符
  const handleUpdateOperation = (operation: string) => {
    onUpdate({ ...item, operation });
  };

  // 更新条件值
  const handleUpdateValue = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ ...item, value: e.target.value });
  };

  // 更新比较值
  const handleUpdateCompareValue = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ ...item, compareValue: e.target.value });
  };

  return (
    <div className={styles.container}>
      <ConditionOperation
        value={item.operation}
        onChange={handleUpdateOperation}
      />
      <div className={styles.inputGroup}>
        <div className={styles.inputRow}>
          <If condition={!!renderConditionValue}>
            <Then>
              {renderConditionValue?.(item.value, (v) =>
                onUpdate({ ...item, value: v })
              )}
            </Then>
            <Else>
              <EasyVarInput
                vars={vars}
                value={item.value}
                onChange={handleUpdateValue}
                size="small"
                placeholder={i18n.text(
                  "block.flow.node.config.reqParam.value.placeholder"
                )}
                className={styles.valueInput}
              />
            </Else>
          </If>
        </div>
        <div className={styles.inputRow}>
          <EasyVarInput
            vars={vars}
            value={item.compareValue}
            onChange={handleUpdateCompareValue}
            size="small"
            placeholder={i18n.text(
              "block.flow.node.config.reqParam.value.placeholder"
            )}
            className={styles.valueInput}
          />
        </div>
      </div>
      <div className={styles.deleteBtn}>
        <Icon
          size={16}
          button
          type={IconType.REMOVE}
          onClick={() => onDelete(item.id)}
        />
      </div>
    </div>
  );
};

export default BasicConditionItem;

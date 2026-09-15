import React from "react";
import styles from "./DsConditionItem.less";
import { ConditionOperation } from "./components";
import { EasyVarInput, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Select } from "antd";

interface DsConditionItemProps {
  vars: LogicFlow.VarItem[];
  item: LogicFlow.IfConditionItem;
  showLogicOperator: boolean;
  onUpdate: (item: LogicFlow.IfConditionItem) => void;
  onDelete: (itemId: string) => void;
  dsCols: Db.DbsColumn[];
}

const DsConditionItem = (props: DsConditionItemProps) => {
  const { vars, item, onUpdate, onDelete, dsCols } = props;
  const i18n = useI18n();
  // 更新操作符
  const handleUpdateOperation = (operation: string) => {
    onUpdate({ ...item, operation });
  };

  // 更新条件值
  const handleUpdateValue = (v: string) => {
    onUpdate({ ...item, value: v });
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
          <Select
            value={item.value}
            onSelect={handleUpdateValue}
            size={"small"}
            className={styles.valueInput}
            placeholder={i18n.text(
              "block.flow.node.ds.conditions.item.placeholder"
            )}
          >
            {dsCols.map((dsCol) => {
              return (
                <Select.Option key={dsCol.id} value={dsCol.id}>
                  {dsCol.name}
                </Select.Option>
              );
            })}
          </Select>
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

export default DsConditionItem;

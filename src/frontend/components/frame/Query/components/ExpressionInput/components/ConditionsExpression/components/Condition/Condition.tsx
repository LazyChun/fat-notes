import React from "react";
import classNames from "classnames";
import styles from "./Condition.less";
import { ConditionItem } from "../";
import { TrueValue, FalseValue, RemoveCondition } from "./components";
import { useI18n } from "hooks";
import { Space } from "antd";
import { FatForm } from "components";
interface ConditionProps {
  condition: Block.ExpressionCondition;
}

// 条件
const Condition = (props: ConditionProps) => {
  const { condition } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.content)}>
        <FatForm>
          {condition.items.map((item, index) => {
            return (
              <ConditionItem
                key={item.id}
                condition={condition}
                isFirst={index === 0}
                conditionItem={item}
              />
            );
          })}
          <FatForm.Item
            label={i18n.text(
              "block.query.expression.type.conditions.dispalyValue"
            )}
            style={{ marginBottom: 0 }}
          >
            <Space>
              <TrueValue condition={condition} />
              <FalseValue condition={condition} />
            </Space>
          </FatForm.Item>
        </FatForm>
      </div>
      <RemoveCondition condition={condition} />
    </div>
  );
};

export default Condition;

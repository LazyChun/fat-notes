import React from "react";
import classNames from "classnames";
import styles from "./ConditionsExpression.less";
import { useI18n } from "hooks";
import { Condition, AddCondition } from "./components";

interface ConditionsExpressionProps {
  query: Block.Query;
}

// 条件表达式
const ConditionsExpression = (props: ConditionsExpressionProps) => {
  const { query } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.label)}>
        {i18n.text("block.query.expression.type.conditions")}
      </div>
      <div className={styles.content}>
        {query?.expressionConfig?.conditionsValue?.map((item) => {
          return <Condition key={item.id} condition={item} />;
        })}
        <div>
          <AddCondition />
        </div>
      </div>
    </div>
  );
};

export default ConditionsExpression;

import React, { useContext } from "react";
import styles from "./MathExpression.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import { Input } from "antd";
import { QueryContext } from "../../../query";

interface MathExpressionProps {
  query: Block.Query;
}

// 数学表达式
const MathExpression = (props: MathExpressionProps) => {
  const { query } = props;
  const i18n = useI18n();
  const { updateQuery } = useContext(QueryContext);

  const handleChange = (v: string) => {
    updateQuery({
      ...query,
      expressionConfig: { ...query.expressionConfig, mathValue: v },
    });
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.label)}>
        {i18n.text("block.query.expression.type.match.expression")}
      </div>
      <Input
        className={classNames(styles.input)}
        value={query.expressionConfig.mathValue}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={i18n.text(
          "block.query.expression.type.match.expression.placeholder"
        )}
      />
    </div>
  );
};

export default MathExpression;

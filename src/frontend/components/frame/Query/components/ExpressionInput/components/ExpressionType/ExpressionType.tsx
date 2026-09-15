import React, { useContext } from "react";
import styles from "./ExpressionType.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import { Select } from "antd";
import { QueryContext } from "../../../query";

interface ExpressionTypeProps {
  query: Block.Query;
}

// 表达式类型
const ExpressionType = (props: ExpressionTypeProps) => {
  const { query } = props;
  const { updateQuery } = useContext(QueryContext);
  // 国际化
  const i18n = useI18n();
  const hanldeSelectType = (type: string) => {
    updateQuery({
      ...query,
      expressionConfig: { ...query.expressionConfig, type },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.label)}>
        {i18n.text("block.query.expression.type")}
      </div>
      <Select
        style={{ width: 200 }}
        onSelect={(v) => hanldeSelectType(v)}
        value={query.expressionConfig.type}
      >
        <Select.Option value={"math"}>
          {i18n.text("block.query.expression.type.match")}
        </Select.Option>
        <Select.Option value={"condition"}>
          {i18n.text("block.query.expression.type.condition")}
        </Select.Option>
      </Select>
    </div>
  );
};

export default ExpressionType;

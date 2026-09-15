import React from "react";
import { useI18n } from "hooks";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { basic, block } from "utils";

interface AddExpressionProps {
  item: Block.Item;
  onUpdateConfig: (item: Block.Item) => void;
}

const AddExpression = (props: AddExpressionProps) => {
  const { item, onUpdateConfig } = props;
  const i18n = useI18n();
  const queries = item.reqParams?.queries || [];
  // 添加表达式
  const hanldeAddExpression = () => {
    const newQuery: Block.Query = {
      id: basic.uuid(),
      queryMode: "none",
      refId: block.getQueryOrderName(queries),
      type: "expression",
      show: true,
      dbSource: "expression",
      expressionConfig: {
        type: "math",
        mathValue: "",
      },
    };
    const newQueries = queries.concat(newQuery);
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, queries: newQueries },
    });
  };
  return (
    <Button icon={<PlusOutlined />} onClick={() => hanldeAddExpression()}>
      {i18n.text("block.query.expression")}
    </Button>
  );
};

export default AddExpression;

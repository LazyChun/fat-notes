import React, { useContext } from "react";
import { IconButton } from "components";
import { MinusCircleOutlined } from "@ant-design/icons";
import { QueryContext } from "@/components/frame/Query/components/query";

interface RemoveConditionProps {
  condition: Block.ExpressionCondition;
}

const RemoveCondition = (props: RemoveConditionProps) => {
  const { condition } = props;
  const { query, updateQuery } = useContext(QueryContext);
  const handleRemove = () => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query.expressionConfig,
        conditionsValue: query.expressionConfig?.conditionsValue?.filter(
          (item) => item.id !== condition?.id
        ),
      },
    });
  };
  return (
    <IconButton type={"icon"} size={24} onClick={() => handleRemove()}>
      <MinusCircleOutlined />
    </IconButton>
  );
};

export default RemoveCondition;

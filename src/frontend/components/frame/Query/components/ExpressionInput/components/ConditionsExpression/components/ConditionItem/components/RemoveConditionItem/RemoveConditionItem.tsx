import React, { useContext } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { QueryContext } from "@/components/frame/Query/components/query";

interface RemoveConditionItemProps {
  condition: Block.ExpressionCondition;
  conditionItem: Block.ExpressionConditionItem;
}

const RemoveConditionItem = (props: RemoveConditionItemProps) => {
  const { condition, conditionItem } = props;
  const items = condition.items || [];
  const { query, updateQuery } = useContext(QueryContext);
  const disabled = items.length <= 1;
  // 删除条件
  const hanldeRemove = () => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query.expressionConfig,
        conditionsValue: query.expressionConfig?.conditionsValue?.map((c) => {
          if (c.id === condition.id) {
            return {
              ...c,
              items: c.items?.filter((item) => {
                return item.id !== conditionItem.id;
              }),
            };
          }
          return c;
        }),
      },
    });
  };
  if (disabled) {
    return null;
  }
  return (
    <Icon
      type={IconType.TRASH}
      onClick={() => hanldeRemove()}
      size={16}
      button
      disabled={disabled}
    />
  );
};

export default RemoveConditionItem;

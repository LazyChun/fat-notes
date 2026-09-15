import React, { useContext } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { QueryContext } from "@/components/frame/Query/components/query";
import { basic } from "utils";
import { head } from "lodash";

interface AddConditionItemProps {
  condition: Block.ExpressionCondition;
  conditionItem: Block.ExpressionConditionItem;
}

const AddConditionItem = (props: AddConditionItemProps) => {
  const { condition, conditionItem } = props;
  const { query, updateQuery, item } = useContext(QueryContext);
  const queries = item.reqParams.queries;
  const otherQueries = queries.filter((q) => q.id !== query.id);
  // 删除条件
  const hanldeAdd = () => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query?.expressionConfig,
        conditionsValue: query?.expressionConfig?.conditionsValue?.map((c) => {
          if (c.id === condition.id) {
            const items = c.items;
            const currentIndex = items?.findIndex(
              (i) => i.id === conditionItem.id
            );
            const leftItems = items?.filter(
              (_, index) => index <= currentIndex
            );
            const rightItems = items?.filter(
              (_, index) => index > currentIndex
            );
            return {
              ...c,
              items: [
                ...leftItems,
                {
                  id: basic.uuid(),
                  queryId: head(otherQueries)?.id,
                  relation: "and",
                  aggregation: "avg",
                  operator: "largerThan",
                },
                ...rightItems,
              ],
            };
          }

          return c;
        }),
      },
    });
  };
  return (
    <Icon onClick={() => hanldeAdd()} type={IconType.ADD} size={16} button />
  );
};

export default AddConditionItem;

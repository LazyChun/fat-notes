import React, { useContext } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import classNames from "classnames";
import styles from "./AddCondition.less";
import { useI18n } from "hooks";
import { QueryContext } from "@/components/frame/Query/components/query";
import { basic } from "utils";
import { head } from "lodash";

interface AddConditionProps {}

// 添加条件
const AddCondition = (props: AddConditionProps) => {
  const i18n = useI18n();
  const { query, updateQuery, item } = useContext(QueryContext);
  const queries = item.reqParams.queries;
  const otherQueries = queries.filter((q) => q.id !== query.id);
  // 添加条件
  const handleAdd = () => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query.expressionConfig,
        conditionsValue: [
          ...(query.expressionConfig?.conditionsValue || []),
          {
            id: basic.uuid(),
            items: [
              {
                id: basic.uuid(),
                queryId: head(otherQueries)?.id,
                relation: "and",
                aggregation: "avg",
                operator: "largerThan",
              },
            ],
            trueValue: "1",
            trueValueAggregation: "avg",
            falseValueAggregation: "avg",
          },
        ],
      },
    });
  };
  return (
    <div onClick={() => handleAdd()} className={classNames(styles.container)}>
      <Icon type={IconType.ADD} size={16} />
      {i18n.text("block.query.expression.type.conditions.add")}
    </div>
  );
};

export default AddCondition;

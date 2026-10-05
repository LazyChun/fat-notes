import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./ConditionItem.less";
import { If, Else, Then, When } from "react-if";
import { useI18n } from "hooks";
import { Select, Dropdown, InputNumber, Space } from "antd";
import { useAppSelector } from "reducers/store";
import { QueryContext } from "@/components/frame/Query/components/query";
import { AddConditionItem, RemoveConditionItem } from "./components";
import { FatForm, Icon } from "components";
import { IconType } from "enums";

interface ConditionItemProps {
  isFirst?: boolean;
  condition: Block.ExpressionCondition;
  conditionItem: Block.ExpressionConditionItem;
}

// 条件单项
const ConditionItem = (props: ConditionItemProps) => {
  const { isFirst, conditionItem, condition } = props;
  const { query, updateQuery, item } = useContext(QueryContext);
  const i18n = useI18n();
  const queries = item?.reqParams?.queries || [];
  const hanldeUpdateItem = (key: string, value: string) => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query.expressionConfig,
        conditionsValue: query.expressionConfig?.conditionsValue?.map((c) => {
          if (c.id === condition.id) {
            return {
              ...c,
              items: c.items.map((item) => {
                if (item.id === conditionItem.id) {
                  return { ...item, [key]: value };
                }
                return item;
              }),
            };
          }
          return c;
        }),
      },
    });
  };
  return (
    <FatForm.Item
      style={{ marginBottom: 4 }}
      label={
        <If condition={isFirst}>
          <Then>
            <div>
              {i18n.text("block.query.expression.type.condition.when")}
            </div>
          </Then>
          <Else>
            <div>
              <Space size={4}>
                {i18n.text(
                  "block.query.expression.type.condition." +
                    conditionItem.relation
                )}
                <Dropdown
                  trigger={["click"]}
                  menu={{
                    items: [
                      {
                        key: "and",
                        label: i18n.text(
                          "block.query.expression.type.condition.and"
                        ),
                        onClick: () => {
                          hanldeUpdateItem("relation", "and");
                        },
                      },
                      {
                        key: "or",
                        label: i18n.text(
                          "block.query.expression.type.condition.or"
                        ),
                        onClick: () => {
                          hanldeUpdateItem("relation", "or");
                        },
                      },
                    ],
                  }}
                >
                  <span>
                    <Icon
                      button
                      noStopPropagation
                      size={16}
                      type={IconType.CHEVRON_DOWN}
                    />
                  </span>
                </Dropdown>
              </Space>
            </div>
          </Else>
        </If>
      }
    >
      <div className={classNames(styles.container)}>
        <Space.Compact>
          <Select
            style={{ minWidth: 56, maxWidth: 56 }}
            placeholder={i18n.text(
              "block.query.expression.type.condition.querySelect.placeholder"
            )}
            value={conditionItem.queryId}
            onSelect={(v) => hanldeUpdateItem("queryId", v)}
          >
            {queries
              .filter((q) => q.id !== query.id)
              .map((query) => {
                return (
                  <Select.Option key={query.id} value={query.id}>
                    {query.refId}
                  </Select.Option>
                );
              })}
          </Select>
          <Select
            style={{ maxWidth: 86, minWidth: 86 }}
            onSelect={(v) => hanldeUpdateItem("aggregation", v)}
            value={conditionItem.aggregation}
          >
            {[
              // "value",
              "avg",
              "min",
              "max",
              "sum",
              "count",
              "first",
              "last",
              "median",
              "diff",
              "diffAbs",
              "percentDiff",
              "percentDiffAbs",
              "countNonNull",
              "maxDiff",
              "percentMaxDiff",
            ].map((key) => {
              return (
                <Select.Option key={key} value={key}>
                  {i18n.text("block.query.expression.condition.agg." + key)}
                </Select.Option>
              );
            })}
          </Select>
          <Select
            style={{ width: 68, maxWidth: 68, minWidth: 68 }}
            onSelect={(v) => hanldeUpdateItem("operator", v)}
            value={conditionItem.operator}
          >
            <Select.Option value={"largerThan"}>{">"}</Select.Option>
            <Select.Option value={"lessThan"}>{"<"}</Select.Option>
            <Select.Option value={"equal"}>{"="}</Select.Option>
            <Select.Option value={"notEqual"}>{"<>"}</Select.Option>
            <Select.Option value={"largerThanEqual"}>{">="}</Select.Option>
            <Select.Option value={"lessThanEqual"}>{"<="}</Select.Option>
            <Select.Option value={"empty"}>{"为空"}</Select.Option>
          </Select>
          <When condition={conditionItem.operator !== "empty"}>
            <InputNumber
              placeholder={i18n.text("common.input.placeholder")}
              controls={false}
              value={conditionItem.compareValue}
              onChange={(v) => hanldeUpdateItem("compareValue", String(v))}
            />
          </When>
        </Space.Compact>
        <Space size={2} className={classNames(styles.buttons)}>
          <AddConditionItem
            condition={condition}
            conditionItem={conditionItem}
          />
          <RemoveConditionItem
            condition={condition}
            conditionItem={conditionItem}
          />
        </Space>
      </div>
    </FatForm.Item>
  );
};

export default ConditionItem;

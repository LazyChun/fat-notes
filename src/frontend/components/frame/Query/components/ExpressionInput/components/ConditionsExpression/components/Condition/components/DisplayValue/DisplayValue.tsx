import React, { useContext } from "react";
import styles from "./DisplayValue.less";
import classNames from "classnames";
import { Space, AutoComplete, Select } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { QueryContext } from "@/components/frame/Query/components/query";
import { get } from "lodash";
import { When } from "react-if";

interface DisplayValueProps {
  hintText: string;
  condition: Block.ExpressionCondition;
  valueKey: string;
  placeholder: string;
}

const DisplayValue = (props: DisplayValueProps) => {
  const { hintText, valueKey, condition, placeholder } = props;
  const i18n = useI18n();
  const { query, item, updateQuery } = useContext(QueryContext);
  const value = get(condition, valueKey);
  const valueAggregation = get(condition, valueKey + "Aggregation");
  const otherQueries = item.reqParams?.queries.filter((q) => q.id !== query.id);
  const handleChange = (key: string, value: string) => {
    updateQuery({
      ...query,
      expressionConfig: {
        ...query.expressionConfig,
        conditionsValue: query.expressionConfig?.conditionsValue?.map((c) => {
          if (c.id === condition.id) {
            return { ...c, [key]: value };
          }
          return c;
        }),
      },
    });
  };
  const handleChangeValue = (value: string) => {
    handleChange(valueKey, value);
  };
  const handleChangeAgg = (agg: string) => {
    handleChange(valueKey + "Aggregation", agg);
  };
  return (
    <Space.Compact>
      <AutoComplete
        value={value}
        placeholder={placeholder}
        style={{ minWidth: 72 }}
        onChange={(v) => handleChangeValue(v)}
        options={otherQueries.map((q) => ({ value: q.refId }))}
        suffixIcon={
          <Tip text={hintText}>
            <InfoCircleOutlined />
          </Tip>
        }
      />
      <When condition={!!otherQueries.find((q) => q.refId === value)}>
        <Select value={valueAggregation} onSelect={(v) => handleChangeAgg(v)}>
          {[
            "value",
            "avg",
            "min",
            "max",
            "sum",
            "count",
            "last",
            "median",
            "diff",
            "diffAbs",
            "percentDiff",
            "percentDiffAbs",
            "countNonNull",
          ].map((key) => {
            return (
              <Select.Option key={key} value={key}>
                {i18n.text("block.query.expression.condition.agg." + key)}
              </Select.Option>
            );
          })}
        </Select>
      </When>
    </Space.Compact>
  );
};

export default DisplayValue;

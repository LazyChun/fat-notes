import React from "react";
import classNames from "classnames";
import styles from "./QueryFormat.less";
import { useI18n, useQueryDisplayName } from "hooks";
import {
  DisplayHighLight,
  DisplayBox,
  SimpleInputBox,
} from "../../../../Common";
import { Space } from "antd";
import { Checkbox, InputNumber, Select, Input } from "antd";
import { UnitSelector } from "components";
import { isNil } from "lodash";
import { When } from "react-if";
import { QueryDimensionAliases } from "./components";

interface QueryFormatProps {
  queryFormat: Block.QueryFormat;
  query: Block.Query;
  onUpdateQueryFormat: (
    queryId: string,
    key: string,
    value: string | boolean | number | Block.DimensionAlias[]
  ) => void;
}

const QueryFormat = (props: QueryFormatProps) => {
  const { queryFormat, query, onUpdateQueryFormat } = props;
  const i18n = useI18n();
  const { displayName, getDimensionNameById } = useQueryDisplayName({ query });
  // 更新queryFormat
  const handleUpdateQueryFormat = (
    key: string,
    value: string | boolean | number | Block.DimensionAlias[]
  ) => {
    onUpdateQueryFormat(queryFormat.queryId, key, value);
  };

  return (
    <DisplayBox className={classNames(styles.container)}>
      <Space>
        <DisplayHighLight>
          <span style={{ color: "#1f62e0" }}>{query.refId}</span>
        </DisplayHighLight>
        <DisplayHighLight>{displayName}</DisplayHighLight>
      </Space>
      <div className={classNames(styles.content)}>
        <DisplayBox>
          <Space>
            <SimpleInputBox
              title={i18n.text("block.query.format.customUnit")}
              noTipWhen={!queryFormat?.customUnit}
            >
              <UnitSelector
                style={{ minWidth: 80 }}
                value={queryFormat?.customUnit}
                placeholder={i18n.text("block.query.format.unit")}
                onSelect={(v) => handleUpdateQueryFormat("customUnit", v)}
                enUnit={queryFormat?.enUnit}
              />
            </SimpleInputBox>
            <Space size={0}>
              <Checkbox
                checked={queryFormat?.enUnit}
                onChange={(e) =>
                  handleUpdateQueryFormat("enUnit", e.target.checked)
                }
              >
                <DisplayHighLight>
                  {i18n.text("block.query.format.enUnit")}
                </DisplayHighLight>
              </Checkbox>
              <Checkbox
                checked={queryFormat?.autoCarryOverOfUnits}
                onChange={(e) =>
                  handleUpdateQueryFormat(
                    "autoCarryOverOfUnits",
                    e.target.checked
                  )
                }
              >
                <DisplayHighLight>
                  {i18n.text("block.query.format.autoCarryOver")}
                </DisplayHighLight>
              </Checkbox>
            </Space>
          </Space>
        </DisplayBox>
        <DisplayBox>
          <Space>
            <SimpleInputBox
              title={i18n.text("block.query.format.customPrecision")}
              noTipWhen={isNil(queryFormat?.precision)}
            >
              <InputNumber
                maxLength={1}
                max={9}
                min={0}
                style={{ minWidth: 120 }}
                onChange={(v) => handleUpdateQueryFormat("precision", v)}
                value={queryFormat?.precision}
                placeholder={i18n.text("block.query.format.customPrecision")}
              />
            </SimpleInputBox>
            <SimpleInputBox
              title={i18n.text("block.query.format.numericalConversion")}
              noTipWhen={isNil(queryFormat?.valueConversion)}
            >
              <Select
                placeholder={i18n.text(
                  "block.query.format.numericalConversion"
                )}
                style={{ minWidth: 98 }}
                allowClear
                onClear={() =>
                  handleUpdateQueryFormat("numberConversion", undefined)
                }
                value={queryFormat?.valueConversion}
                onSelect={(v) => handleUpdateQueryFormat("numberConversion", v)}
              >
                <Select.Option value={true}>
                  <DisplayHighLight>
                    {i18n.text("common.bool.open")}
                  </DisplayHighLight>
                </Select.Option>
                <Select.Option value={false}>
                  <DisplayHighLight>
                    {i18n.text("common.bool.close")}
                  </DisplayHighLight>
                </Select.Option>
              </Select>
            </SimpleInputBox>
          </Space>
        </DisplayBox>
        <SimpleInputBox
          title={i18n.text("block.query.queryAlias")}
          noTipWhen={!queryFormat?.queryAlias}
        >
          <Input
            value={queryFormat?.queryAlias}
            onChange={(e) =>
              handleUpdateQueryFormat("queryAlias", e.target.value)
            }
            placeholder={i18n.text("block.query.queryAlias")}
          />
        </SimpleInputBox>
        <When condition={!queryFormat?.queryAlias && query?.type === "query"}>
          <SimpleInputBox
            title={i18n.text("block.query.metricAlias")}
            noTipWhen={!queryFormat?.metricAlias}
          >
            <Input
              value={queryFormat?.metricAlias}
              onChange={(e) =>
                handleUpdateQueryFormat("metricAlias", e.target.value)
              }
              placeholder={i18n.text("block.query.metricAlias")}
            />
          </SimpleInputBox>
          <QueryDimensionAliases
            query={query}
            dimensionAliases={queryFormat.dimensionAliases}
            onGetDimensionName={getDimensionNameById}
            onUpdateQueryFormat={handleUpdateQueryFormat}
          />
        </When>
      </div>
    </DisplayBox>
  );
};

export default QueryFormat;

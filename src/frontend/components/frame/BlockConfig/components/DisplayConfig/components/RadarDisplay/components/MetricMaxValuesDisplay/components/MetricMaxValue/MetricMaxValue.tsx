import React from "react";
import styles from "./MetricMaxValue.less";
import { DisplayBox, DisplayHighLight } from "../../../../../Common";
import classNames from "classnames";
import { Space, InputNumber, Select } from "antd";
import { useQueryDisplayName, useI18n } from "hooks";
import { FatForm } from "components";

interface MetricMaxValueProps {
  item: BlockOptions.MetricMaxValue;
  query: Block.Query;
  onUpdateMaxValue: (key: string, value: string | boolean | number) => void;
  defaultUnit: string;
  units: UnitState.Unit[];
  enUnit?: boolean;
}

const MetricMaxValue = (props: MetricMaxValueProps) => {
  const { item, onUpdateMaxValue, query, units, defaultUnit, enUnit } = props;
  const i18n = useI18n();
  const { displayName } = useQueryDisplayName({ query });
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        style={{ marginBottom: 0 }}
        label={
          <Space>
            <DisplayHighLight>
              <span style={{ color: "#1f62e0" }}>{query.refId}</span>
            </DisplayHighLight>
            <DisplayHighLight>{displayName}</DisplayHighLight>
          </Space>
        }
      >
        <Space.Compact>
          <InputNumber
            min={0}
            onChange={(v) => onUpdateMaxValue("maxValue", v)}
            value={item.maxValue}
            controls={false}
            size={"small"}
            style={{ minWidth: 140 }}
          />
          <Select
            onSelect={(v) => onUpdateMaxValue("maxValueUnit", v)}
            value={item.maxValueUnit || defaultUnit}
            size={"small"}
            placeholder={i18n.text(
              "common.metricMaxValues.item.unit.placeholder"
            )}
            style={{ minWidth: 60 }}
          >
            {units.map((u) => {
              const uName =
                u.type === "default"
                  ? enUnit
                    ? u.id
                    : i18n.text(u.name)
                  : u.name;
              return (
                <Select.Option key={u.id} value={u.id}>
                  <DisplayHighLight>{uName}</DisplayHighLight>
                </Select.Option>
              );
            })}
          </Select>
        </Space.Compact>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default MetricMaxValue;

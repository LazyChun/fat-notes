import React, { useMemo } from "react";
import { Select, Space } from "antd";
import { MinusOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { useI18n } from "hooks";
import styles from "./FilterItem.less";

interface FilterItemProps {
  filter: LogicFlow.ComputerMetricFilter;
  metricIndex: number;
  onRemoveFilter: (metricIndex: number, filterId: string) => void;
  onUpdateFilter: (
    metricIndex: number,
    filterId: string,
    patch: Partial<LogicFlow.ComputerMetricFilter>,
  ) => void;
}

const FilterItem = (props: FilterItemProps) => {
  const { filter, metricIndex, onRemoveFilter, onUpdateFilter } = props;
  const i18n = useI18n();

  const filterKeyOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [
      {
        value: "value",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.filterKey.value",
        ),
      },
      {
        value: "processName",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.filterKey.processName",
        ),
      },
      {
        value: "processId",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.filterKey.processId",
        ),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const operatorOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [
      {
        value: "equal",
        label: i18n.text("block.flow.node.config.operator.equal"),
      },
      {
        value: "notEqual",
        label: i18n.text("block.flow.node.config.operator.notEqual"),
      },
      {
        value: "contains",
        label: i18n.text("block.flow.node.config.operator.contains"),
      },
      {
        value: "notContains",
        label: i18n.text("block.flow.node.config.operator.notContains"),
      },
      {
        value: "greaterThan",
        label: i18n.text("block.flow.node.config.operator.greaterThan"),
      },
      {
        value: "lessThan",
        label: i18n.text("block.flow.node.config.operator.lessThan"),
      },
      {
        value: "greaterOrEqual",
        label: i18n.text("block.flow.node.config.operator.greaterOrEqual"),
      },
      {
        value: "lessOrEqual",
        label: i18n.text("block.flow.node.config.operator.lessOrEqual"),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const filterValuePlaceholder = i18n.text(
    "block.flow.node.config.computerPerformance.filters.value.placeholder",
  );

  return (
    <div className={styles.filterItem}>
      <Space.Compact className={styles.filterCompact}>
        <Select
          size="small"
          className={styles.filterKeySelect}
          value={filter.key}
          onSelect={(v: string) =>
            onUpdateFilter(metricIndex, filter.id, { key: v })
          }
          options={filterKeyOptions}
        />
        <Select
          size="small"
          className={styles.operatorSelect}
          value={filter.operator}
          onSelect={(v: string) =>
            onUpdateFilter(metricIndex, filter.id, { operator: v })
          }
          options={operatorOptions}
        />
        <Select
          size="small"
          mode="tags"
          className={styles.filterValueSelect}
          value={filter.value || []}
          onChange={(v) =>
            onUpdateFilter(metricIndex, filter.id, {
              value: (v as string[]) || [],
            })
          }
          placeholder={filterValuePlaceholder}
        />
      </Space.Compact>
      <div
        className={classNames(styles.iconBtn, styles.delete)}
        onClick={() => onRemoveFilter(metricIndex, filter.id)}
      >
        <MinusOutlined />
      </div>
    </div>
  );
};

export default FilterItem;

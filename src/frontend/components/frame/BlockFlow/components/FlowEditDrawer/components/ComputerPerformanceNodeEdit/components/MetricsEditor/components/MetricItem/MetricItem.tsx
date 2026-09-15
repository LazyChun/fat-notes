import React, { useMemo } from "react";
import { Select, Tooltip, Space } from "antd";
import { FilterOutlined, MinusOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { useI18n } from "hooks";
import styles from "./MetricItem.less";
import { SquareLabel } from "components";
import FilterItem from "../FilterItem/FilterItem";

type MetricId = LogicFlow.ComputerMetric["metricId"];
type Aggregate = LogicFlow.ComputerMetric["aggregate"];
type FilterLogic = LogicFlow.ComputerMetric["filterLogic"];

interface MetricItemProps {
  metric: LogicFlow.ComputerMetric;
  metricIndex: number;
  onRemoveMetric: (index: number) => void;
  onUpdateMetric: (
    index: number,
    patch: Partial<LogicFlow.ComputerMetric>,
  ) => void;
  onAddFilter: (metricIndex: number) => void;
  onRemoveFilter: (metricIndex: number, filterId: string) => void;
  onUpdateFilter: (
    metricIndex: number,
    filterId: string,
    patch: Partial<LogicFlow.ComputerMetricFilter>,
  ) => void;
}

const MetricItem = (props: MetricItemProps) => {
  const {
    metric,
    metricIndex,
    onRemoveMetric,
    onUpdateMetric,
    onAddFilter,
    onRemoveFilter,
    onUpdateFilter,
  } = props;
  const i18n = useI18n();

  const metricOptions = useMemo(() => {
    const opts: Array<{ value: MetricId; label: string }> = [
      {
        value: "cpuUsage",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.metric.cpu",
        ),
      },
      {
        value: "memoryUsage",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.metric.memory",
        ),
      },
      {
        value: "diskUsage",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.metric.disk",
        ),
      },
      {
        value: "networkUsage",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.metric.network",
        ),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const aggregateOptions = useMemo(() => {
    const opts: Array<{ value: Aggregate; label: string }> = [
      {
        value: "last",
        label: i18n.text("block.flow.node.config.aggregate.last"),
      },
      {
        value: "avg",
        label: i18n.text("block.flow.node.config.aggregate.avg"),
      },
      {
        value: "max",
        label: i18n.text("block.flow.node.config.aggregate.max"),
      },
      {
        value: "min",
        label: i18n.text("block.flow.node.config.aggregate.min"),
      },
      {
        value: "sum",
        label: i18n.text("block.flow.node.config.aggregate.sum"),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const filterLogicAndText = i18n.text(
    "block.flow.node.config.computerPerformance.filterLogic.and",
  );
  const filterLogicOrText = i18n.text(
    "block.flow.node.config.computerPerformance.filterLogic.or",
  );

  const filters = metric.filters || [];
  const label = String.fromCharCode(65 + metricIndex); // 65 is 'A'

  return (
    <div className={styles.metricItem}>
      <div className={styles.metricRow}>
        <div className={styles.metricLabel}>
          <SquareLabel selected size="small">
            {label}
          </SquareLabel>
        </div>
        <Space.Compact className={styles.metricCompact}>
          <Select
            size="small"
            className={styles.metricSelect}
            value={metric.metricId}
            onSelect={(v: MetricId) =>
              onUpdateMetric(metricIndex, { metricId: v })
            }
            options={metricOptions}
          />
          <Select
            size="small"
            className={styles.aggregateSelect}
            value={metric.aggregate}
            onSelect={(v: Aggregate) =>
              onUpdateMetric(metricIndex, { aggregate: v })
            }
            options={aggregateOptions}
          />
        </Space.Compact>

        <Tooltip title="Add Filter">
          <div
            className={classNames(styles.iconBtn, {
              [styles.active]: filters.length > 0,
            })}
            onClick={() => onAddFilter(metricIndex)}
          >
            <FilterOutlined />
          </div>
        </Tooltip>
        <Tooltip title="Delete Metric">
          <div
            className={classNames(styles.iconBtn, styles.delete)}
            onClick={() => onRemoveMetric(metricIndex)}
          >
            <MinusOutlined />
          </div>
        </Tooltip>
      </div>

      {filters.length > 0 && (
        <div className={styles.filterContainer}>
          {filters.length > 1 && (
            <div className={styles.logicWrapper}>
              <Select
                size="small"
                className={styles.logicSelect}
                value={(metric.filterLogic as FilterLogic) || "and"}
                onSelect={(v: FilterLogic) =>
                  onUpdateMetric(metricIndex, { filterLogic: v })
                }
                options={[
                  { value: "and", label: filterLogicAndText },
                  { value: "or", label: filterLogicOrText },
                ]}
                dropdownMatchSelectWidth={false}
              />
            </div>
          )}
          <div
            className={classNames(styles.filterList, {
              [styles.hasLogic]: filters.length > 1,
            })}
          >
            {filters.map((f) => (
              <FilterItem
                key={f.id}
                filter={f}
                metricIndex={metricIndex}
                onRemoveFilter={onRemoveFilter}
                onUpdateFilter={onUpdateFilter}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MetricItem;

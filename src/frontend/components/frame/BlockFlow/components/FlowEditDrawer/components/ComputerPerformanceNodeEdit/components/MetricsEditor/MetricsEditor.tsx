import React from "react";
import styles from "./MetricsEditor.less";
import { useFlowNode, useI18n } from "hooks";
import { basic } from "utils";
import { MetricItem } from "./components";
import { Icon } from "components";
import { IconType } from "enums";

const MetricsEditor = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } =
    useFlowNode<LogicFlow.ComputerPerformanceNode>();

  const metrics = node.metrics || [];

  const onAddMetric = () => {
    const next = [...metrics];
    next.push({
      id: basic.uuid(),
      metricId: "cpuUsage",
      aggregate: "last",
      filterLogic: "and",
      filters: [],
    });
    onUpdateNode({ id: node.id, metrics: next });
  };

  const onRemoveMetric = (index: number) => {
    const next = metrics.filter((_, i) => i !== index);
    onUpdateNode({ id: node.id, metrics: next });
  };

  const onUpdateMetric = (
    index: number,
    patch: Partial<LogicFlow.ComputerMetric>,
  ) => {
    const next = metrics.map((m, i) => (i === index ? { ...m, ...patch } : m));
    onUpdateNode({ id: node.id, metrics: next });
  };

  const onAddFilter = (metricIndex: number) => {
    const metric = metrics[metricIndex];
    if (!metric) return;
    const nextFilters: LogicFlow.ComputerMetricFilter[] = [
      ...(metric.filters || []),
      {
        id: basic.uuid(),
        key: "processName",
        operator: "contains",
        value: [],
      },
    ];
    onUpdateMetric(metricIndex, { filters: nextFilters });
  };

  const onRemoveFilter = (metricIndex: number, filterId: string) => {
    const metric = metrics[metricIndex];
    if (!metric) return;
    const nextFilters = (metric.filters || []).filter((f) => f.id !== filterId);
    onUpdateMetric(metricIndex, { filters: nextFilters });
  };

  const onUpdateFilter = (
    metricIndex: number,
    filterId: string,
    patch: Partial<LogicFlow.ComputerMetricFilter>,
  ) => {
    const metric = metrics[metricIndex];
    if (!metric) return;
    const nextFilters = (metric.filters || []).map((f) =>
      f.id === filterId ? { ...f, ...patch } : f,
    );
    onUpdateMetric(metricIndex, { filters: nextFilters });
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span>
          {i18n.text(
            "block.flow.node.config.computerPerformance.metrics.title",
          )}
        </span>
        <Icon
          size={20}
          onClick={() => onAddMetric()}
          type={IconType.ADD}
          button
        />
      </div>

      {metrics.map((m, metricIndex) => (
        <MetricItem
          key={metricIndex}
          metric={m}
          metricIndex={metricIndex}
          onRemoveMetric={onRemoveMetric}
          onUpdateMetric={onUpdateMetric}
          onAddFilter={onAddFilter}
          onRemoveFilter={onRemoveFilter}
          onUpdateFilter={onUpdateFilter}
        />
      ))}
    </div>
  );
};

export default MetricsEditor;

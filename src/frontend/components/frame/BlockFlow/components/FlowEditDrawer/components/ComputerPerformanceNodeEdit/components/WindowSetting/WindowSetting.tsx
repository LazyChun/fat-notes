import React, { useMemo } from "react";
import { InputNumber, Select, Space } from "antd";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import styles from "../../ComputerPerformanceNodeEdit.less";

type TimeUnit = "ms" | "s" | "m" | "h" | "d";

const WindowSetting = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } =
    useFlowNode<LogicFlow.ComputerPerformanceNode>();

  const timeUnitOptions = useMemo(() => {
    const opts: Array<{ value: TimeUnit; label: string }> = [
      {
        value: "ms",
        label: i18n.text("block.flow.node.config.wait.timeUnit.ms"),
      },
      {
        value: "s",
        label: i18n.text("block.flow.node.config.wait.timeUnit.s"),
      },
      {
        value: "m",
        label: i18n.text("block.flow.node.config.wait.timeUnit.m"),
      },
      {
        value: "h",
        label: i18n.text("block.flow.node.config.wait.timeUnit.h"),
      },
      {
        value: "d",
        label: i18n.text("block.flow.node.config.wait.timeUnit.d"),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const onChangeRelativeTime = (value: number | null) => {
    onUpdateNode({
      id: node.id,
      relativeTime: value == null ? 1 : Math.max(1, Math.floor(value)),
    });
  };

  const onChangeRelativeTimeUnit = (value: TimeUnit) => {
    onUpdateNode({
      id: node.id,
      relativeTimeUnit: value,
    });
  };

  return (
    <FatForm.Item
      style={{ marginBottom: 8 }}
      label={i18n.text(
        "block.flow.node.config.computerPerformance.window.title",
      )}
    >
      <Space size={6} align="center">
        <span className={styles.inlinePrefix}>
          {i18n.text(
            "block.flow.node.config.computerPerformance.window.recent",
          )}
        </span>
        <Space.Compact>
          <InputNumber
            size="small"
            min={1}
            value={node.relativeTime ?? 1}
            onChange={onChangeRelativeTime}
          />
          <Select
            size="small"
            style={{ width: 80 }}
            value={(node.relativeTimeUnit as TimeUnit) || "s"}
            onSelect={onChangeRelativeTimeUnit}
            options={timeUnitOptions}
          />
        </Space.Compact>
      </Space>
    </FatForm.Item>
  );
};

export default WindowSetting;

import React, { useContext, useMemo } from "react";
import styles from "./WaitNdoeEdit.less";
import { Space, AutoComplete, Select, Radio, Slider } from "antd";
import { useI18n, useFlowNode } from "hooks";
import { FlowCollapse } from "../base";
import { FlowNodeContext } from "contexts";
import { isNil } from "lodash";

interface WaitNodeEditProps {}

// 时间选项
const TIME_OPTIONS = [
  { value: "1" },
  { value: "2" },
  { value: "3" },
  { value: "4" },
  { value: "5" },
  { value: "10" },
  { value: "20" },
  { value: "30" },
];

// 等待节点配置
const WaitNodeEdit = (props: WaitNodeEditProps) => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.WaitNode>();
  const tNode = node as LogicFlow.WaitNode;

  // 时间单位选项
  const timeUnitOptions = useMemo(
    () => [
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
    ],
    [i18n],
  );

  // 更新等待时间
  const handleTimeChange = (value: string) => {
    // 只允许数字输入
    if (value === "" || /^\d+$/.test(value)) {
      onUpdateNode({
        ...tNode,
        time: value === "" ? undefined : parseInt(value, 10),
      });
    }
  };

  // 更新时间单位
  const handleTimeUnitChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      timeUnit: value,
    });
  };

  // 切换等待类型
  const handleWaitTypeChange = (e: any) => {
    const val = e.target.value;
    onUpdateNode({
      ...tNode,
      waitType: val,
      randomTimeRange:
        val === "random" && !tNode.randomTimeRange
          ? [1, 5]
          : tNode.randomTimeRange,
    });
  };

  // 更新随机时间范围
  const handleRandomRangeChange = (val: number | number[]) => {
    if (Array.isArray(val)) {
      onUpdateNode({
        ...tNode,
        randomTimeRange: val,
      });
    }
  };

  const handleBlur = () => {
    if (isNil(tNode?.time)) {
      handleTimeChange("3");
    }
  };

  const currentWaitType = tNode.waitType || "fixed";

  return (
    <div className={styles.container}>
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.wait.title")}
      >
        <div style={{ marginTop: 8, marginBottom: 8 }}>
          <Radio.Group
            value={currentWaitType}
            onChange={handleWaitTypeChange}
            style={{ width: "100%", display: "flex" }}
            size="small"
          >
            <Radio.Button
              value="fixed"
              style={{ flex: 1, textAlign: "center" }}
            >
              {i18n.text("block.flow.node.config.wait.type.fixed")}
            </Radio.Button>
            <Radio.Button
              value="random"
              style={{ flex: 1, textAlign: "center" }}
            >
              {i18n.text("block.flow.node.config.wait.type.random")}
            </Radio.Button>
          </Radio.Group>
        </div>

        {currentWaitType === "fixed" && (
          <Space.Compact style={{ width: "100%", marginTop: 4 }}>
            <AutoComplete
              size={"small"}
              style={{ flex: 1 }}
              value={tNode?.time?.toString()}
              onChange={handleTimeChange}
              options={TIME_OPTIONS}
              placeholder={i18n.text(
                "block.flow.node.config.wait.time.placeholder",
              )}
              onBlur={() => handleBlur()}
            />
            <Select
              size={"small"}
              style={{ width: 80 }}
              value={tNode.timeUnit ?? "s"}
              onChange={handleTimeUnitChange}
              options={timeUnitOptions}
            />
          </Space.Compact>
        )}

        {currentWaitType === "random" && (
          <div style={{ padding: "0 4px" }}>
            <Slider
              range
              min={0}
              max={60}
              value={(tNode.randomTimeRange as [number, number]) || [1, 5]}
              onChange={handleRandomRangeChange}
            />
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontSize: 12 }}>
                {tNode.randomTimeRange
                  ? `${tNode.randomTimeRange[0]} - ${tNode.randomTimeRange[1]}`
                  : "1 - 5"}
              </span>
              <Select
                size={"small"}
                style={{ width: 80 }}
                value={tNode.timeUnit ?? "s"}
                onChange={handleTimeUnitChange}
                options={timeUnitOptions}
              />
            </div>
          </div>
        )}
      </FlowCollapse>
    </div>
  );
};

export default WaitNodeEdit;

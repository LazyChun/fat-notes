import React from "react";
import styles from "./LoopCron.less";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { CronSecondSelector, FatRadioGroup } from "components";
import { InputNumber, Select, Radio, Space } from "antd";
import { When } from "react-if";

interface LoopCronProps {
  node: LogicFlow.LoopNode;
}

const LoopCron = (props: LoopCronProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.LoopNode>();

  // 更新定时类型
  const handleCronTypeChange = (e: any) => {
    onUpdateNode({
      ...node,
      cronType: e.target.value,
    });
  };

  // 更新cron表达式
  const handleCronChange = (value: string) => {
    onUpdateNode({
      ...node,
      cron: value,
    });
  };

  // 更新循环间隔
  const handleIntervalChange = (value: number | null) => {
    onUpdateNode({
      ...node,
      loopInterval: value || 1,
    });
  };

  // 更新间隔单位
  const handleIntervalUnitChange = (value: string) => {
    onUpdateNode({
      ...node,
      loopIntervalUnit: value,
    });
  };

  return (
    <FlowCollapse title={i18n.text("block.flow.node.loop.loopCron.title")}>
      <div className={styles.container}>
        <FatRadioGroup
          size="small"
          value={node.cronType}
          onChange={handleCronTypeChange}
        >
          <Radio.Button value={"interval"}>
            {i18n.text("block.flow.node.loop.loopCron.interval")}
          </Radio.Button>
          <Radio.Button value={"cron"}>
            {i18n.text("block.flow.node.loop.loopCron.cron")}
          </Radio.Button>
        </FatRadioGroup>
        <When condition={node.cronType === "cron"}>
          <CronSecondSelector value={node.cron} onChange={handleCronChange} />
        </When>
        <When condition={node.cronType === "interval"}>
          <Space.Compact>
            <InputNumber
              value={node.loopInterval}
              placeholder={i18n.text(
                "block.flow.node.loop.loopCron.interval.placeholder"
              )}
              size={"small"}
              min={1}
              style={{ flex: 1 }}
              controls={false}
              onChange={handleIntervalChange}
            />
            <Select
              size={"small"}
              value={node.loopIntervalUnit}
              onChange={handleIntervalUnitChange}
            >
              <Select.Option value={"ms"}>{i18n.text("unit.ms")}</Select.Option>
              <Select.Option value={"s"}>{i18n.text("unit.s")}</Select.Option>
              <Select.Option value={"min"}>
                {i18n.text("unit.min")}
              </Select.Option>
              <Select.Option value={"h"}>{i18n.text("unit.h")}</Select.Option>
            </Select>
          </Space.Compact>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default LoopCron;

import React from "react";
import styles from "./LoopTimes.less";
import { Select, Space, InputNumber } from "antd";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { When } from "react-if";

interface LoopTimesProps {
  node: LogicFlow.LoopNode;
}

const LoopTimes = (props: LoopTimesProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.LoopNode>();

  // 更新循环次数类型
  const handleLoopTimesTypeChange = (value: string) => {
    onUpdateNode({
      ...node,
      loopTimesType: value,
      // 切换到custom时，默认设置loopTimes为3
      loopTimes: value === "custom" ? node.loopTimes || 3 : node.loopTimes,
    });
  };

  // 更新循环次数
  const handleLoopTimesChange = (value: number | null) => {
    onUpdateNode({
      ...node,
      loopTimes: value || 1,
    });
  };

  // 失焦时校验
  const handleLoopTimeBlur = () => {
    if (!node.loopTimes || node.loopTimes < 1) {
      onUpdateNode({
        ...node,
        loopTimes: 1,
      });
    }
  };

  return (
    <FlowCollapse title={i18n.text("block.flow.node.loop.loopTimes.title")}>
      <div className={styles.container}>
        <Space>
          <Select
            size={"small"}
            value={node?.loopTimesType}
            onChange={handleLoopTimesTypeChange}
          >
            <Select.Option value={"noLimit"}>
              {i18n.text("block.flow.node.loop.loopTimes.noLimit")}
            </Select.Option>
            <Select.Option value={"custom"}>
              {i18n.text("block.flow.node.loop.loopTimes.custom")}
            </Select.Option>
          </Select>
          <When condition={node?.loopTimesType === "custom"}>
            <InputNumber
              onBlur={handleLoopTimeBlur}
              size={"small"}
              value={node?.loopTimes}
              min={1}
              onChange={handleLoopTimesChange}
              controls={false}
            />
          </When>
        </Space>
      </div>
    </FlowCollapse>
  );
};

export default LoopTimes;

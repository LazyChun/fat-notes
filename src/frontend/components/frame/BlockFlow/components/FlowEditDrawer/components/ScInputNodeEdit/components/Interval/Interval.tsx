import React from "react";
import "./Interval.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber } from "antd";

const Interval = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScInputNode>();
  const interval = node.interval || 0;

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scInput.interval")}>
      <span>{i18n.text("block.flow.node.config.scInput.interval.every")}</span>
      <InputNumber
        size="small"
        value={interval}
        min={0}
        onChange={(v) => onUpdateNode({ id: node.id, interval: v || 0 })}
        style={{ width: 80, margin: "0 8px" }}
      />
      <span>{i18n.text("block.flow.node.config.scInput.interval.ms")}</span>
    </FatForm.Item>
  );
};

export default Interval;

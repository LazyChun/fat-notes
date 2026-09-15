import React from "react";
import "./Interval.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber } from "antd";

const Interval = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();
  const interval = node.interval || 200;

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scFindText.interval")}
    >
      <span>{i18n.text("block.flow.node.config.scFindText.interval.every")}</span>
      <InputNumber
        value={interval}
        min={0}
        onChange={(v) => onUpdateNode({ id: node.id, interval: v || 200 })}
        style={{ width: 80, margin: "0 8px" }}
      />
      <span>{i18n.text("block.flow.node.config.scFindText.interval.ms")}</span>
    </FatForm.Item>
  );
};

export default Interval;

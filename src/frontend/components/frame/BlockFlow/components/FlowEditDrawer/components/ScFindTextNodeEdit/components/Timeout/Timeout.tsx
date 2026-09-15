import React from "react";
import "./Timeout.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber } from "antd";

const Timeout = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();
  const timeout = node.timeout || 60;

  if (node.findType !== "loop") {
    return null;
  }

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindText.timeout")}>
      <InputNumber
        value={timeout}
        min={1}
        onChange={(v) => onUpdateNode({ id: node.id, timeout: v || 60 })}
        addonAfter={i18n.text("block.flow.node.config.scFindText.timeout.unit")}
        style={{ width: "100%" }}
      />
    </FatForm.Item>
  );
};

export default Timeout;

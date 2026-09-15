import React from "react";
import { InputNumber } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const Amount = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScrollNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scScroll.amount")}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <InputNumber
          size="small"
          min={1}
          style={{ width: 160 }}
          value={node.amount ?? 100}
          onChange={(val) => onUpdateNode({ id: node.id, amount: val ?? 100 })}
        />
        <span style={{ fontSize: 12, color: "rgba(0, 0, 0, 0.65)" }}>px</span>
      </div>
    </FatForm.Item>
  );
};

export default Amount;

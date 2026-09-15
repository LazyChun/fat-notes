import React from "react";
import { InputNumber } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const ScrollDuration = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScrollNode>();

  if (node.scrollType !== "smooth") {
    return null;
  }

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scScroll.duration")}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <InputNumber
          size="small"
          min={0}
          style={{ width: 100 }}
          value={node.duration}
          onChange={(val) => onUpdateNode({ id: node.id, duration: val ?? undefined })}
        />
        <span style={{ fontSize: 12, color: "rgba(0, 0, 0, 0.65)" }}>ms</span>
      </div>
    </FatForm.Item>
  );
};

export default ScrollDuration;

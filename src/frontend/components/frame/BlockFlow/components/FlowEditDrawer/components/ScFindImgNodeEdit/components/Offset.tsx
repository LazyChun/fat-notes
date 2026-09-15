import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber, Space } from "antd";

const Offset = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindImgNode>();
  const mouseAction = node.mouseAction || "none";
  const offsetX = node.offsetX || 0;
  const offsetY = node.offsetY || 0;

  if (mouseAction === "none") {
    return null;
  }

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindImg.offset")}>
      <Space>
        <span>X</span>
        <InputNumber
          value={offsetX}
          onChange={(v) => onUpdateNode({ id: node.id, offsetX: v || 0 })}
          style={{ width: 80 }}
        />
        <span>Y</span>
        <InputNumber
          value={offsetY}
          onChange={(v) => onUpdateNode({ id: node.id, offsetY: v || 0 })}
          style={{ width: 80 }}
        />
      </Space>
    </FatForm.Item>
  );
};

export default Offset;

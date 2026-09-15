import React from "react";
import "./RepeatCount.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber } from "antd";

const RepeatCount = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScInputNode>();
  const repeatCount = node.repeatCount || 1;

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scInput.repeatCount")}
    >
      <InputNumber
        size="small"
        value={repeatCount}
        min={1}
        onChange={(v) => onUpdateNode({ id: node.id, repeatCount: v || 1 })}
        style={{ width: 120 }}
      />
    </FatForm.Item>
  );
};

export default RepeatCount;

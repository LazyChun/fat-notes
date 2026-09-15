import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const MouseButton = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScMouseClickNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scMouseClick.button")}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.button || "left"}
        onChange={(val) => onUpdateNode({ id: node.id, button: val })}
        options={[
          {
            value: "left",
            label: i18n.text("block.flow.node.config.scMouseClick.button.left"),
          },
          {
            value: "right",
            label: i18n.text("block.flow.node.config.scMouseClick.button.right"),
          },
          {
            value: "middle",
            label: i18n.text("block.flow.node.config.scMouseClick.button.middle"),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default MouseButton;

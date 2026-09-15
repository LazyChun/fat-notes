import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const ClickType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScMouseClickNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scMouseClick.clickType")}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.clickType || "click"}
        onChange={(val) => onUpdateNode({ id: node.id, clickType: val })}
        options={[
          {
            value: "click",
            label: i18n.text("block.flow.node.config.scMouseClick.clickType.click"),
          },
          {
            value: "doubleClick",
            label: i18n.text("block.flow.node.config.scMouseClick.clickType.doubleClick"),
          },
          {
            value: "down",
            label: i18n.text("block.flow.node.config.scMouseClick.clickType.down"),
          },
          {
            value: "up",
            label: i18n.text("block.flow.node.config.scMouseClick.clickType.up"),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default ClickType;

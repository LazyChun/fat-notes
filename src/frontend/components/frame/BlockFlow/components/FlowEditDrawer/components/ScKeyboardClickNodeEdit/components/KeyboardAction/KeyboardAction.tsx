import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const KeyboardAction = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScKeyboardClickNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scKeyboardClick.action")}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.action || "click"}
        onChange={(val) => onUpdateNode({ id: node.id, action: val })}
        options={[
          {
            value: "click",
            label: i18n.text(
              "block.flow.node.config.scKeyboardClick.action.click",
            ),
          },
          {
            value: "press",
            label: i18n.text(
              "block.flow.node.config.scKeyboardClick.action.press",
            ),
          },
          {
            value: "release",
            label: i18n.text(
              "block.flow.node.config.scKeyboardClick.action.release",
            ),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default KeyboardAction;

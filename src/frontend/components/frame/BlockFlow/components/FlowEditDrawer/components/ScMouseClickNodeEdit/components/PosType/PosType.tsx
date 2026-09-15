import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const PosType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScMouseClickNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scMouseClick.posType")}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.posType || "current"}
        onChange={(val) => onUpdateNode({ id: node.id, posType: val })}
        options={[
          {
            value: "current",
            label: i18n.text("block.flow.node.config.scMouseClick.posType.current"),
          },
          {
            value: "custom",
            label: i18n.text("block.flow.node.config.scMouseClick.posType.custom"),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default PosType;

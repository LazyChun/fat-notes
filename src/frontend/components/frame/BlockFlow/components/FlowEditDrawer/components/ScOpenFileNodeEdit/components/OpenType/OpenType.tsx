import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const OpenType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScOpenFileNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scOpenFile.openType")}
      style={{ marginBottom: 8 }}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.openType || "default"}
        onChange={(val) => onUpdateNode({ id: node.id, openType: val })}
        options={[
          {
            value: "default",
            label: i18n.text(
              "block.flow.node.config.scOpenFile.openType.default",
            ),
          },
          {
            value: "custom",
            label: i18n.text(
              "block.flow.node.config.scOpenFile.openType.custom",
            ),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default OpenType;

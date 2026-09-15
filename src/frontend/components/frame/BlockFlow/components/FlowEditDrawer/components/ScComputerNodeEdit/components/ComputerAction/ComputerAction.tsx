import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const ComputerAction = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScComputerNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scComputer.computerAction")}
      style={{ marginBottom: 8 }}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.computerAction || "shutdown"}
        onChange={(val) => onUpdateNode({ id: node.id, computerAction: val })}
        options={[
          {
            value: "shutdown",
            label: i18n.text(
              "block.flow.node.config.scComputer.computerAction.shutdown",
            ),
          },
          {
            value: "restart",
            label: i18n.text(
              "block.flow.node.config.scComputer.computerAction.restart",
            ),
          },
          {
            value: "logoff",
            label: i18n.text(
              "block.flow.node.config.scComputer.computerAction.logoff",
            ),
          },
          {
            value: "sleep",
            label: i18n.text(
              "block.flow.node.config.scComputer.computerAction.sleep",
            ),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default ComputerAction;

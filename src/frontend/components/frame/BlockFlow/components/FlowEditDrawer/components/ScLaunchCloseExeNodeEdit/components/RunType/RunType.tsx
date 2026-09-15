import React from "react";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const RunType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScLaunchCloseExeNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scLaunchCloseExe.runType")}
      style={{ marginBottom: 8 }}
    >
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.runType || "start"}
        onChange={(val) => onUpdateNode({ id: node.id, runType: val })}
        options={[
          {
            value: "start",
            label: i18n.text(
              "block.flow.node.config.scLaunchCloseExe.runType.start",
            ),
          },
          {
            value: "close",
            label: i18n.text(
              "block.flow.node.config.scLaunchCloseExe.runType.close",
            ),
          },
        ]}
      />
    </FatForm.Item>
  );
};

export default RunType;

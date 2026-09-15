import React, { useMemo } from "react";
import { FatForm } from "components";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";

const WriteType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScWriteToClipboardNode>();

  const options = useMemo(
    () => [
      {
        value: "text",
        label: i18n.text("block.flow.node.config.scWriteToClipboard.type.text"),
      },
      {
        value: "file",
        label: i18n.text("block.flow.node.config.scWriteToClipboard.type.file"),
      },
    ],
    [i18n.locale],
  );

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scWriteToClipboard.type")}
      style={{ marginBottom: 8 }}
    >
      <Select
        size="small"
        value={node.writeType || "text"}
        onChange={(value) => onUpdateNode({ id: node.id, writeType: value })}
        options={options}
        style={{ width: "100%" }}
      />
    </FatForm.Item>
  );
};

export default WriteType;


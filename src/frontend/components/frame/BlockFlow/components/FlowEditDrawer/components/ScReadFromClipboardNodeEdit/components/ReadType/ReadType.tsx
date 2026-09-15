import React, { useMemo } from "react";
import { FatForm } from "components";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";

const ReadType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } =
    useFlowNode<LogicFlow.ScReadFromClipboardNode>();

  const options = useMemo(
    () => [
      {
        value: "text",
        label: i18n.text("block.flow.node.config.scReadFromClipboard.type.text"),
      },
      {
        value: "file",
        label: i18n.text("block.flow.node.config.scReadFromClipboard.type.file"),
      },
    ],
    [i18n.locale],
  );

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scReadFromClipboard.type")}
      style={{ marginBottom: 8 }}
    >
      <Select
        size="small"
        value={node.readType || "text"}
        onChange={(value) => onUpdateNode({ id: node.id, readType: value })}
        options={options}
        style={{ width: "100%" }}
      />
    </FatForm.Item>
  );
};

export default ReadType;


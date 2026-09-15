import React from "react";
import "./PasteMode.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Switch } from "antd";

const PasteMode = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScInputNode>();
  const pasteMode = node.pasteMode || false;

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scInput.pasteMode")}
      valuePropName="checked"
    >
      <Switch
        checked={pasteMode}
        size="small"
        onChange={(checked) =>
          onUpdateNode({ id: node.id, pasteMode: checked })
        }
      />
    </FatForm.Item>
  );
};

export default PasteMode;

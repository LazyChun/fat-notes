import React from "react";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm } from "components";

const KeyInput = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ScKeyboardClickNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scKeyboardClick.key")}>
      <EasyVarInput
        vars={vars}
        size="small"
        value={node.key || ""}
        onChange={(e) => onUpdateNode({ id: node.id, key: e.target.value })}
        placeholder={i18n.text("block.flow.node.config.scKeyboardClick.key.placeholder")}
      />
    </FatForm.Item>
  );
};

export default KeyInput;

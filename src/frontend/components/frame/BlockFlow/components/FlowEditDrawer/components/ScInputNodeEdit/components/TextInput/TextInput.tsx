import React from "react";
import "./TextInput.less";
import { EasyVarInput, FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";

const TextInput = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ScInputNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scInput.text")}>
      <EasyVarInput
        vars={vars}
        size="small"
        value={node.text || ""}
        onChange={(e) => onUpdateNode({ id: node.id, text: e.target.value })}
        placeholder={i18n.text(
          "block.flow.node.config.scInput.text.placeholder"
        )}
      />
    </FatForm.Item>
  );
};

export default TextInput;

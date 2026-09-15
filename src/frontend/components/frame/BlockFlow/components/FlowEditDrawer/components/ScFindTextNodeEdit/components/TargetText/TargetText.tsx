import React from "react";
import "./TargetText.less";
import { EasyVarInput, FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { MouseTextPicker } from "../../../base";

const TargetText = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ScFindTextNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindText.text")}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <EasyVarInput
          vars={vars}
          size="small"
          style={{ flex: 1 }}
          value={node.text || ""}
          onChange={(e) => onUpdateNode({ id: node.id, text: e.target.value })}
          placeholder={i18n.text(
            "block.flow.node.config.scFindText.text.placeholder",
          )}
        />
        <MouseTextPicker
          onPick={(text) => onUpdateNode({ id: node.id, text })}
        />
      </div>
    </FatForm.Item>
  );
};

export default TargetText;

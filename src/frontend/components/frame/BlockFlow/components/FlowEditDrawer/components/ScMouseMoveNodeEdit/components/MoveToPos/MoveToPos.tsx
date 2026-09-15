import React from "react";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm } from "components";
import { MousePosPicker } from "../../../base";

const MoveToPos = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.ScMouseMoveNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scMouseMove.layout")}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, color: "rgba(0, 0, 0, 0.65)" }}>X</span>
        <EasyVarInput
          vars={vars}
          size="small"
          style={{ width: 110 }}
          value={node.x ?? ""}
          onChange={(e) => onUpdateNode({ id: node.id, x: e.target.value })}
        />
        <span style={{ fontSize: 12, color: "rgba(0, 0, 0, 0.65)" }}>Y</span>
        <EasyVarInput
          vars={vars}
          size="small"
          style={{ width: 110 }}
          value={node.y ?? ""}
          onChange={(e) => onUpdateNode({ id: node.id, y: e.target.value })}
        />
        <MousePosPicker
          onPick={(pos) =>
            onUpdateNode({ id: node.id, x: String(pos.x), y: String(pos.y) })
          }
        />
      </div>
    </FatForm.Item>
  );
};

export default MoveToPos;

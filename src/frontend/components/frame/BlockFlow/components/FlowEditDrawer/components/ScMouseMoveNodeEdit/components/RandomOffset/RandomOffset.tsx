import React from "react";
import { Checkbox } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm } from "components";

const RandomOffset = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.ScMouseMoveNode>();

  return (
    <FatForm.Item>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Checkbox
          checked={node.addOffset}
          onChange={(e) =>
            onUpdateNode({ id: node.id, addOffset: e.target.checked })
          }
        >
          {i18n.text("block.flow.node.config.scMouseMove.addOffset")}
        </Checkbox>

        {node.addOffset && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              paddingLeft: 24,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "rgba(0, 0, 0, 0.65)",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {i18n.text("block.flow.node.config.scMouseMove.xOffset")}
            </span>
            <EasyVarInput
              vars={vars}
              size="small"
              style={{ width: 80 }}
              value={node.xOffset ?? "0"}
              onChange={(e) =>
                onUpdateNode({ id: node.id, xOffset: e.target.value })
              }
            />

            <span
              style={{
                fontSize: 12,
                color: "rgba(0, 0, 0, 0.65)",
                marginLeft: 8,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {i18n.text("block.flow.node.config.scMouseMove.yOffset")}
            </span>
            <EasyVarInput
              vars={vars}
              size="small"
              style={{ width: 80 }}
              value={node.yOffset ?? "0"}
              onChange={(e) =>
                onUpdateNode({ id: node.id, yOffset: e.target.value })
              }
            />
          </div>
        )}
      </div>
    </FatForm.Item>
  );
};

export default RandomOffset;

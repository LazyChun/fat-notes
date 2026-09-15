import React from "react";
import { Radio, InputNumber } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const MoveType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScMouseMoveNode>();

  return (
    <>
      <FatForm.Item
        label={i18n.text("block.flow.node.config.scMouseMove.moveType")}
      >
        <Radio.Group
          value={node.moveType || "instant"}
          onChange={(e) =>
            onUpdateNode({ id: node.id, moveType: e.target.value })
          }
        >
          <Radio value="instant">
            {i18n.text("block.flow.node.config.scMouseMove.moveType.instant")}
          </Radio>
          <Radio value="smooth">
            {i18n.text("block.flow.node.config.scMouseMove.moveType.smooth")}
          </Radio>
        </Radio.Group>
      </FatForm.Item>

      {node.moveType === "smooth" && (
        <FatForm.Item
          label={i18n.text("block.flow.node.config.scMouseMove.duration")}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <InputNumber
              size="small"
              min={0}
              style={{ width: 100 }}
              value={node.duration}
              onChange={(val) =>
                onUpdateNode({ id: node.id, duration: val ?? undefined })
              }
            />
            <span style={{ fontSize: 12, color: "rgba(0, 0, 0, 0.65)" }}>
              ms
            </span>
          </div>
        </FatForm.Item>
      )}
    </>
  );
};

export default MoveType;

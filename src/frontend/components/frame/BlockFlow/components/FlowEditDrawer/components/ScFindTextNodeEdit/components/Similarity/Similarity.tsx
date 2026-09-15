import React from "react";
import "./Similarity.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber } from "antd";

const Similarity = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();
  const similarity = node.similarity ?? 0.9;

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scFindText.similarity")}
    >
      <InputNumber
        value={similarity * 100}
        min={0}
        max={100}
        onChange={(v) =>
          onUpdateNode({
            id: node.id,
            similarity: v !== null ? Number(v) / 100 : 0.9,
          })
        }
        suffix={<span>%</span>}
        style={{ width: "100%" }}
      />
    </FatForm.Item>
  );
};

export default Similarity;

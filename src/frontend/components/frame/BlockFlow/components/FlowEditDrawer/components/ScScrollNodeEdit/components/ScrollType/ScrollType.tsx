import React from "react";
import { Radio } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const ScrollType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScrollNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scScroll.scrollType")}>
      <Radio.Group
        value={node.scrollType || "instant"}
        onChange={(e) => onUpdateNode({ id: node.id, scrollType: e.target.value })}
      >
        <Radio value="instant">
          {i18n.text("block.flow.node.config.scScroll.scrollType.instant")}
        </Radio>
        <Radio value="smooth">
          {i18n.text("block.flow.node.config.scScroll.scrollType.smooth")}
        </Radio>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default ScrollType;

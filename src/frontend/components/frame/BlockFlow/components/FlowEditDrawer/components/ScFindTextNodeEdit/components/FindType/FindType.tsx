import React from "react";
import "./FindType.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Radio, InputNumber, Space } from "antd";

const FindType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();
  const findType = node.findType || "repeat";
  const repeatCount = node.repeatCount || 1;

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scFindText.findType")}
    >
      <Radio.Group
        value={findType}
        onChange={(e) => onUpdateNode({ id: node.id, findType: e.target.value })}
      >
        <Space orientation="vertical">
          <Radio value="repeat">
            {i18n.text("block.flow.node.config.scFindText.findType.repeat")}
            <InputNumber
              size="small"
              min={1}
              value={repeatCount}
              onChange={(v) => onUpdateNode({ id: node.id, repeatCount: v || 1 })}
              style={{ width: 60, margin: "0 8px" }}
              disabled={findType !== "repeat"}
            />
            {i18n.text("block.flow.node.config.scFindText.findType.times")}
          </Radio>
          <Radio value="loop">
            {i18n.text("block.flow.node.config.scFindText.findType.loop")}
          </Radio>
        </Space>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default FindType;

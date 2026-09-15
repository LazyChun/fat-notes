import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Radio, InputNumber, Space } from "antd";

const FindType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindImgNode>();
  const findType = node.findType || "repeat";
  const repeatCount = node.repeatCount || 1;

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindImg.findType")}>
      <Radio.Group
        value={findType}
        onChange={(e) =>
          onUpdateNode({ id: node.id, findType: e.target.value })
        }
      >
        <Space orientation="vertical">
          <Radio value="repeat">
            {i18n.text("block.flow.node.config.scFindImg.findType.repeat")}
            <InputNumber
              size="small"
              min={1}
              value={repeatCount}
              onChange={(v) =>
                onUpdateNode({ id: node.id, repeatCount: v || 1 })
              }
              style={{ width: 60, margin: "0 8px" }}
              disabled={findType !== "repeat"}
            />
            {i18n.text("block.flow.node.config.scFindImg.findType.times")}
          </Radio>
          <Radio value="loop">{i18n.text("block.flow.node.config.scFindImg.findType.loop")}</Radio>
        </Space>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default FindType;

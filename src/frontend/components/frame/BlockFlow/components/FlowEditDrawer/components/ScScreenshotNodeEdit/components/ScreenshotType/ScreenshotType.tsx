import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Radio } from "antd";
import "./ScreenshotType.less";

const ScreenshotType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScreenshotNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scScreenshot.screenshotType")}
    >
      <Radio.Group
        value={node.screenshotType || "full"}
        onChange={(e) =>
          onUpdateNode({
            id: node.id,
            screenshotType: e.target.value,
          })
        }
      >
        <Radio value="full">
          {i18n.text(
            "block.flow.node.config.scScreenshot.screenshotType.full"
          )}
        </Radio>
        <Radio value="window">
          {i18n.text(
            "block.flow.node.config.scScreenshot.screenshotType.window"
          )}
        </Radio>
        <Radio value="custom">
          {i18n.text(
            "block.flow.node.config.scScreenshot.screenshotType.custom"
          )}
        </Radio>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default ScreenshotType;

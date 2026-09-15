import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Checkbox } from "antd";
import "./SaveToClipboard.less";

const SaveToClipboard = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScreenshotNode>();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scScreenshot.saveToClipboard")}
    >
      <Checkbox
        checked={node.saveToClipboard || false}
        onChange={(e) =>
          onUpdateNode({
            id: node.id,
            saveToClipboard: e.target.checked,
          })
        }
      >
        {i18n.text(
          "block.flow.node.config.scScreenshot.saveToClipboard.checkbox"
        )}
      </Checkbox>
    </FatForm.Item>
  );
};

export default SaveToClipboard;

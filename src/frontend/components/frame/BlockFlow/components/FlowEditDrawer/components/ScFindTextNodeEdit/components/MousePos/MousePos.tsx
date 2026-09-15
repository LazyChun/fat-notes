import React from "react";
import "./MousePos.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Select } from "antd";

const MousePos = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();
  const mouseAction = node.mouseAction || "none";
  const mousePosInRegion = node.mousePosInRegion || "center";

  if (mouseAction === "none") {
    return null;
  }

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindText.mousePos")}>
      <Select
        value={mousePosInRegion}
        onChange={(v) => onUpdateNode({ id: node.id, mousePosInRegion: v })}
      >
        <Select.Option value="center">
          {i18n.text("block.flow.node.config.scFindText.mousePos.center")}
        </Select.Option>
        <Select.Option value="topLeft">
          {i18n.text("block.flow.node.config.scFindText.mousePos.topLeft")}
        </Select.Option>
        <Select.Option value="topRight">
          {i18n.text("block.flow.node.config.scFindText.mousePos.topRight")}
        </Select.Option>
        <Select.Option value="bottomLeft">
          {i18n.text("block.flow.node.config.scFindText.mousePos.bottomLeft")}
        </Select.Option>
        <Select.Option value="bottomRight">
          {i18n.text("block.flow.node.config.scFindText.mousePos.bottomRight")}
        </Select.Option>
      </Select>
    </FatForm.Item>
  );
};

export default MousePos;

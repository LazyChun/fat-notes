import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Select } from "antd";

const MouseAction = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindImgNode>();
  const mouseAction = node.mouseAction || "none";

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindImg.mouseAction")}>
      <Select
        value={mouseAction}
        onChange={(v) => onUpdateNode({ id: node.id, mouseAction: v })}
      >
        <Select.Option value="none">{i18n.text("block.flow.node.config.scFindImg.mouseAction.none")}</Select.Option>
        <Select.Option value="move">{i18n.text("block.flow.node.config.scFindImg.mouseAction.move")}</Select.Option>
        <Select.Option value="click">{i18n.text("block.flow.node.config.scFindImg.mouseAction.click")}</Select.Option>
        <Select.Option value="doubleClick">{i18n.text("block.flow.node.config.scFindImg.mouseAction.doubleClick")}</Select.Option>
        <Select.Option value="rightClick">{i18n.text("block.flow.node.config.scFindImg.mouseAction.rightClick")}</Select.Option>
        <Select.Option value="rightDoubleClick">{i18n.text("block.flow.node.config.scFindImg.mouseAction.rightDoubleClick")}</Select.Option>
        <Select.Option value="middleClick">{i18n.text("block.flow.node.config.scFindImg.mouseAction.middleClick")}</Select.Option>
        <Select.Option value="middleDoubleClick">{i18n.text("block.flow.node.config.scFindImg.mouseAction.middleDoubleClick")}</Select.Option>
      </Select>
    </FatForm.Item>
  );
};

export default MouseAction;

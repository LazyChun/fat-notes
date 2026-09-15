import React from "react";
import "./Lang.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Select } from "antd";

const Lang = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindText.lang")}>
      <Select
        size="small"
        style={{ width: "100%" }}
        value={node.lang}
        placeholder={i18n.text("block.flow.node.config.scFindText.lang.placeholder")}
        allowClear
        onChange={(v) => onUpdateNode({ id: node.id, lang: v })}
      >
        <Select.Option value="cn">
          {i18n.text("block.flow.node.config.scFindText.lang.cn")}
        </Select.Option>
        <Select.Option value="en">
          {i18n.text("block.flow.node.config.scFindText.lang.en")}
        </Select.Option>
      </Select>
    </FatForm.Item>
  );
};

export default Lang;

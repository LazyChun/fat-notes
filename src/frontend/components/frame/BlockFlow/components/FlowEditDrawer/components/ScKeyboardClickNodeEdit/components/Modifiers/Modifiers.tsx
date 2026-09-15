import React from "react";
import { Checkbox, Col, Row } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";

const Modifiers = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScKeyboardClickNode>();

  const modifiers = node.modifiers || [];

  const onChange = (value: string, checked: boolean) => {
    let newModifiers = [...modifiers];
    if (checked) {
      if (!newModifiers.includes(value)) {
        newModifiers.push(value);
      }
    } else {
      newModifiers = newModifiers.filter((m) => m !== value);
    }
    onUpdateNode({ id: node.id, modifiers: newModifiers });
  };

  const renderCheckbox = (label: string, value: string) => (
    <Col span={12}>
      <Checkbox
        checked={modifiers.includes(value)}
        onChange={(e) => onChange(value, e.target.checked)}
      >
        {label}
      </Checkbox>
    </Col>
  );

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scKeyboardClick.modifiers")}
    >
      <Row gutter={[0, 8]}>
        {renderCheckbox("左Ctrl", "ControlLeft")}
        {renderCheckbox("右Ctrl", "ControlRight")}
        {renderCheckbox("左Shift", "ShiftLeft")}
        {renderCheckbox("右Shift", "ShiftRight")}
        {renderCheckbox("左Alt", "AltLeft")}
        {renderCheckbox("右Alt", "AltRight")}
        {renderCheckbox("左Win", "MetaLeft")}
        {renderCheckbox("右Win", "MetaRight")}
      </Row>
    </FatForm.Item>
  );
};

export default Modifiers;

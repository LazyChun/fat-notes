import React from "react";
import { Input, Form } from "antd";
import { useI18n } from "hooks";

interface VarNameProps {
  name: string;
  paramId: string;
  onUpdateName: (name: string) => void;
  // 名称是否可编辑
  nameEditable?: boolean;
}

const VarName = (props: VarNameProps) => {
  const { name, onUpdateName, paramId, nameEditable = true } = props;
  const i18n = useI18n();
  return (
    <div>
      <Form.Item
        name={"inParam_" + paramId}
        style={{ marginBottom: 0, width: 130 }}
        validateFirst
        initialValue={name}
        rules={[
          {
            required: true,
            message: i18n.text(
              "block.flow.node.config.varName.valid.errors.empty"
            ),
          },
        ]}
      >
        <Input
          size={"small"}
          value={name}
          disabled={!nameEditable}
          maxLength={30}
          onChange={(e) => onUpdateName(e.target.value)}
          placeholder={i18n.text("block.flow.node.config.varName.placeholder")}
        />
      </Form.Item>
    </div>
  );
};

export default VarName;

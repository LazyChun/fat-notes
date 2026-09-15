import React from "react";
import { Select, Space } from "antd";
import { FatForm, Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";

interface ImageVarsSelectProps {
  value: string[];
  options: Array<{ label: string; value: string }>;
  onChange: (value: string[]) => void;
}

const ImageVarsSelect = (props: ImageVarsSelectProps) => {
  const { value, options, onChange } = props;
  const i18n = useI18n();
  const label = i18n.text("block.flow.node.config.llm.visionInputs");
  const tip = i18n.text("block.flow.node.config.llm.visionInputs.tip");
  const placeholder = i18n.text(
    "block.flow.node.config.llm.visionInputs.placeholder",
  );
  
  return (
    <FatForm.Item
      style={{ marginBottom: 8 }}
      label={
        <Space size={4}>
          <span>{label}</span>
          <Tip type="tooltip" text={tip}>
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
    >
      <Select
        mode="tags"
        size="small"
        value={value}
        onChange={onChange}
        options={options}
        placeholder={placeholder}
      />
    </FatForm.Item>
  );
};

export default ImageVarsSelect;

import React from "react";
import { InputNumber } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";

interface MaxCharsInputProps {
  value?: number;
  onChange: (value: number) => void;
}

const MaxCharsInput = (props: MaxCharsInputProps) => {
  const { value, onChange } = props;
  const i18n = useI18n();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.documentExtractor.maxChars")}
    >
      <InputNumber
        size="small"
        value={value}
        min={1}
        max={200000}
        style={{ width: "100%" }}
        onChange={(v) => onChange(typeof v === "number" ? v : 5000)}
        placeholder={i18n.text(
          "block.flow.node.config.documentExtractor.maxChars.placeholder",
        )}
      />
    </FatForm.Item>
  );
};

export default MaxCharsInput;

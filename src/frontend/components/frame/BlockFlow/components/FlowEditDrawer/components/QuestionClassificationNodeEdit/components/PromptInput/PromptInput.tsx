import React from "react";
import { FatForm, VarInput } from "components";

interface PromptInputProps {
  label: string;
  value: string;
  vars: Array<{ id: string; name: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
  height?: number;
  tip?: string;
  required?: boolean;
}

const PromptInput = (props: PromptInputProps) => {
  const {
    label,
    value,
    vars,
    onChange,
    placeholder,
    height = 100,
    tip,
    required,
  } = props;
  return (
    <FatForm.Item
      label={label}
      tooltip={tip}
      required={required}
      style={{ marginBottom: 8 }}
    >
      <VarInput
        vars={vars}
        height={height}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    </FatForm.Item>
  );
};

export default PromptInput;

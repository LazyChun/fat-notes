import React from "react";
import { FatForm, VarInput } from "components";
import { useI18n } from "hooks";

type PromptKind = "sys" | "user" | "context";

interface PromptInputProps {
  kind: PromptKind;
  value: string;
  vars: Array<{ id: string; name: string }>;
  onChange: (value: string) => void;
}

const PromptInput = (props: PromptInputProps) => {
  const { kind, value, vars, onChange } = props;
  const i18n = useI18n();
  const configs: Record<
    PromptKind,
    { label: string; placeholder: string; height: number }
  > = {
    sys: {
      label: i18n.text("block.flow.node.config.llm.sysPrompt"),
      placeholder: i18n.text("common.var.placeholder"),
      height: 100,
    },
    user: {
      label: i18n.text("block.flow.node.config.llm.userPrompt"),
      placeholder: i18n.text("common.var.placeholder"),
      height: 120,
    },
    context: {
      label: i18n.text("block.flow.node.config.llm.contextText"),
      placeholder: i18n.text("common.var.placeholder"),
      height: 80,
    },
  };
  const { label, placeholder, height } = configs[kind];
  return (
    <FatForm.Item label={label} style={{ marginBottom: 8 }}>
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

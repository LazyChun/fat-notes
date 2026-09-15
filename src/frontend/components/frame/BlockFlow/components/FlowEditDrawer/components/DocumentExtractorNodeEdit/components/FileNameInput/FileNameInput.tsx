import React from "react";
import { EasyVarInput, FatForm } from "components";
import { useI18n } from "hooks";

interface FileNameInputProps {
  value: string;
  vars: LogicFlow.VarItem[];
  onChange: (value: string) => void;
}

const FileNameInput = (props: FileNameInputProps) => {
  const { value, vars, onChange } = props;
  const i18n = useI18n();

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.documentExtractor.fileName")}
    >
      <EasyVarInput
        vars={vars}
        size="small"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={i18n.text(
          "block.flow.node.config.documentExtractor.fileName.placeholder",
        )}
      />
    </FatForm.Item>
  );
};

export default FileNameInput;

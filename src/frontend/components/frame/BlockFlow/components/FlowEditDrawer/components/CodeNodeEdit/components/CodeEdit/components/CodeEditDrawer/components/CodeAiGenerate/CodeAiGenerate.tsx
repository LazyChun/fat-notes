import React from "react";
import AiScriptGenerate, {
  type AiScriptParam,
} from "@/components/common/AiScriptGenerate/AiScriptGenerate";

interface CodeAiGenerateProps {
  codeType?: string;
  code?: string;
  node: LogicFlow.CodeNode;
  onApply: (code: string) => void;
}

const toHints = (
  params: Array<{
    name?: string;
    fieldKey?: string;
    dataType?: string;
    description?: string;
    parentId?: string;
  }> = [],
  topLevelOnly = false,
): AiScriptParam[] => {
  return params
    .filter(
      (item) =>
        (item.fieldKey || item.name) && (!topLevelOnly || !item.parentId),
    )
    .map((item) => ({
      name: item.fieldKey || item.name || "",
      dataType: item.dataType || "",
      description: item.description || "",
    }));
};

const CodeAiGenerate = (props: CodeAiGenerateProps) => {
  const { codeType, code, node, onApply } = props;
  return (
    <AiScriptGenerate
      scene="flow"
      codeType={codeType || "javascript"}
      code={code || ""}
      inputs={toHints(node.inParams || [])}
      outputs={toHints(node.outParams || [], true)}
      onApply={onApply}
    />
  );
};

export default CodeAiGenerate;

import React, { useMemo } from "react";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";

const FilePath = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } =
    useFlowNode<LogicFlow.ScWriteToClipboardNode>();

  const vars = useMemo(() => {
    return (node.inParams || []).map((p) => ({
      id: p.id,
      name: p.name,
      dataType: p.dataType,
    }));
  }, [node.inParams]);

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scWriteToClipboard.filePath")}
      style={{ marginBottom: 8 }}
    >
      <VarInput
        value={node.filePath || ""}
        placeholder={i18n.text(
          "block.flow.node.config.scWriteToClipboard.filePath.placeholder",
        )}
        onChange={(value) => onUpdateNode({ id: node.id, filePath: value })}
        vars={vars}
        height={80}
      />
    </FatForm.Item>
  );
};

export default FilePath;


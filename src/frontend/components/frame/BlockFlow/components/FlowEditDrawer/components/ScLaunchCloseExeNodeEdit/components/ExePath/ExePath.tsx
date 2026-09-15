import React, { useMemo } from "react";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";

const ExePath = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScLaunchCloseExeNode>();

  const vars = useMemo(() => {
    return node.inParams.map((p) => ({
      id: p.id,
      name: p.name,
      dataType: p.dataType,
    }));
  }, [node.inParams]);

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scLaunchCloseExe.exePath")}
      style={{ marginBottom: 8 }}
    >
      <VarInput
        value={node.exePath || ""}
        placeholder={i18n.text(
          "block.flow.node.config.scLaunchCloseExe.exePath.placeholder",
        )}
        onChange={(value) => onUpdateNode({ id: node.id, exePath: value })}
        vars={vars}
      />
    </FatForm.Item>
  );
};

export default ExePath;

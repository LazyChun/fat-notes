import React, { useMemo } from "react";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";

const CustomOpenType = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScOpenFileNode>();

  const vars = useMemo(() => {
    return node.inParams.map((p) => ({
      id: p.id,
      name: p.name,
      dataType: p.dataType,
    }));
  }, [node.inParams]);

  if (node.openType !== "custom") {
    return null;
  }

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scOpenFile.customOpenType")}
      style={{ marginBottom: 8 }}
    >
      <VarInput
        value={node.customOpenType || ""}
        height={24}
        placeholder={i18n.text(
          "block.flow.node.config.scOpenFile.customOpenType.placeholder",
        )}
        onChange={(value) =>
          onUpdateNode({ id: node.id, customOpenType: value })
        }
        vars={vars}
      />
    </FatForm.Item>
  );
};

export default CustomOpenType;

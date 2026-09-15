import React from "react";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";
import { useMemo } from "react";
import "./SavePath.less";

const SavePath = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScreenshotNode>();

  const vars = useMemo(() => {
    return (node.inParams || []).map((p) => ({
      id: p.id,
      name: p.name,
    }));
  }, [node.inParams]);

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scScreenshot.savePath")}
    >
      <VarInput
        value={node.savePath || ""}
        onChange={(v) =>
          onUpdateNode({
            id: node.id,
            savePath: v,
          })
        }
        placeholder={i18n.text(
          "block.flow.node.config.scScreenshot.savePath.placeholder"
        )}
        vars={vars}
      />
    </FatForm.Item>
  );
};

export default SavePath;

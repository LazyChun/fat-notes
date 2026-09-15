import React from "react";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { Switch } from "antd";

interface OutputFlatProps {
  node: LogicFlow.IterationNode;
}

const OutputFlat = (props: OutputFlatProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.IterationNode>();

  // Toggle flatten output
  const handleOutputFlatChange = (checked: boolean) => {
    onUpdateNode({
      ...node,
      outputFlat: checked,
    });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.interation.parallel.flat.title")}
      hint={i18n.text("block.flow.node.interation.parallel.flat.hint")}
      noExpand={true}
      suffix={
        <Switch
          size="small"
          checked={node.outputFlat ?? false}
          onChange={handleOutputFlatChange}
        />
      }
    >
      <div />
    </FlowCollapse>
  );
};

export default OutputFlat;

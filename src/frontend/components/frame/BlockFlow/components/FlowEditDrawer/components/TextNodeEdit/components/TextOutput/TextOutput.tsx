import React, { useContext } from "react";
import styles from "./TextOutput.less";
import { VarsOutputs } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Checkbox } from "antd";
import { FlowNodeContext } from "contexts";

const TextOutput = () => {
  const { node } = useContext(FlowNodeContext);
  const tNode = node as LogicFlow.TextNode;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.TextNode>();

  const handleOutputToJsonChange = (e: any) => {
    onUpdateNode({
      ...tNode,
      outputToJson: e.target.checked,
    });
  };

  return (
    <VarsOutputs
      defaultExpand={true}
      suffix={
        <Checkbox
          checked={tNode?.outputToJson || false}
          onChange={handleOutputToJsonChange}
        >
          {i18n.text("block.flow.node.config.text.input.textToJson")}
        </Checkbox>
      }
      nodeInfo={tNode}
      tipObjs={[]}
      createOutParamsByInParams={false}
    />
  );
};

export default TextOutput;

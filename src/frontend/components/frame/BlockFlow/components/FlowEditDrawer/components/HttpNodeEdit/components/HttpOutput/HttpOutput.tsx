import React, { useContext, useMemo } from "react";
import { VarsOutputs } from "../../../base";
import { FlowNodeContext } from "contexts";
// HttpOutput配置
const HttpOutput = () => {
  const { node } = useContext(FlowNodeContext);
  // 强制转换
  const tNode = node as LogicFlow.HttpNode;
  const tipObjs = useMemo(() => {
    if (tNode?.enableErrorIgnore && tNode.errorOutJson) {
      return [tNode.errorOutJson];
    }
    return [];
  }, [tNode]);
  return (
    <VarsOutputs
      tipObjs={tipObjs}
      defaultExpand={true}
      nodeInfo={tNode}
      createOutParamsByInParams={false}
      showErrorOutput={tNode?.enableErrorIgnore}
    />
  );
};

export default HttpOutput;

import React, { useContext } from "react";
import { FlowNodeContext } from "contexts";
import styles from "./InNodeEdit.less";
import { VarsInputs, BlockLine } from "../base";

interface InNodeEditProps {}

// 输入点配置
const InNodeEdit = (props: InNodeEditProps) => {
  const { node } = useContext(FlowNodeContext);
  // 强制转换
  const tNode = node as LogicFlow.InNode;
  return (
    <div className={styles.container}>
      <VarsInputs
        showRequired={true}
        isDefaultValue
        defaultExpand={true}
        preNodes={[]}
        nodeInfo={tNode}
      />
    </div>
  );
};

export default InNodeEdit;

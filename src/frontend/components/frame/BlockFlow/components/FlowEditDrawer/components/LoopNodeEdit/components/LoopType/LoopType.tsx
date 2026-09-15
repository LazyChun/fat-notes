import React from "react";
import styles from "./LoopType.less";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { LoopCustomList } from "./components";
import { Icon } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import { useSafeState } from "ahooks";
interface LoopTypeProps {
  node: LogicFlow.LoopNode;
  vars: LogicFlow.VarItem[];
}

// 循环数组
const LoopType = (props: LoopTypeProps) => {
  const { node, vars } = props;
  const i18n = useI18n();
  const [expand, setExpand] = useSafeState(!!node.customLoopItems?.length);
  const { onUpdateNode } = useFlowNode<LogicFlow.LoopNode>();
  // 添加循环项
  const handleAdd = () => {
    const newItem: LogicFlow.LoopItem = {
      id: basic.uuid(),
      value: "",
    };
    onUpdateNode({
      ...node,
      customLoopItems: [...(node.customLoopItems || []), newItem],
    });
  };

  return (
    <FlowCollapse
      defaultExpand={expand}
      title={i18n.text("block.flow.node.loop.loopType.customList")}
      hint={i18n.text("block.flow.node.loop.loopType.customList.hint")}
      suffix={<Icon size={20} button type={IconType.ADD} onClick={handleAdd} />}
    >
      <div className={styles.container}>
        <LoopCustomList vars={vars} node={node} onExpand={setExpand} />
      </div>
    </FlowCollapse>
  );
};

export default LoopType;

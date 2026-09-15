import React from "react";
import { useFlowNode } from "hooks";
import { useI18n } from "hooks";
import { Switch, InputNumber, Slider } from "antd";
import { FlowCollapse } from "../../../base";
import styles from "./TopNList.less";

const TopNList = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ListVarNode>();

  const handleTopNEnableChange = (checked: boolean) => {
    onUpdateNode({
      ...node,
      topNEnable: checked,
      // Reset topN to default when disabled
      topN: checked ? node.topN || 1 : undefined,
    });
  };

  const handleTopNChange = (value: number | null) => {
    onUpdateNode({
      ...node,
      topN: value !== null ? value : 1,
    });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.listVar.topN.title")}
      defaultExpand={node.topNEnable}
      suffix={
        <Switch
          size="small"
          checked={node.topNEnable}
          onChange={handleTopNEnableChange}
        />
      }
    >
      {node.topNEnable && (
        <div className={styles.container}>
          <InputNumber
            min={1}
            size={"small"}
            value={node.topN}
            onChange={handleTopNChange}
          />
          <Slider
            min={1}
            max={20}
            style={{ flex: 1 }}
            value={node.topN}
            onChange={handleTopNChange}
          />
        </div>
      )}
    </FlowCollapse>
  );
};

export default TopNList;

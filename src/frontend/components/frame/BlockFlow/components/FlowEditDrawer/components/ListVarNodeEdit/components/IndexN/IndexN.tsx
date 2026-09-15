import React from "react";
import { useFlowNode } from "hooks";
import { useI18n } from "hooks";
import { Switch, InputNumber, Slider } from "antd";
import { FlowCollapse } from "../../../base";
import styles from "./IndexN.less";

const IndexN = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ListVarNode>();

  const handleIndexNEnableChange = (checked: boolean) => {
    onUpdateNode({
      ...node,
      indexNEnable: checked,
      // Reset indexN to default when disabled
      indexN: checked ? node.indexN || 0 : undefined,
    });
  };

  const handleIndexNChange = (value: number | null) => {
    onUpdateNode({
      ...node,
      indexN: value !== null ? value : 0,
    });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.listVar.indexN.title")}
      defaultExpand={node.indexNEnable}
      suffix={
        <Switch
          size="small"
          checked={node.indexNEnable}
          onChange={handleIndexNEnableChange}
        />
      }
    >
      {node.indexNEnable && (
        <div className={styles.container}>
          <InputNumber
            min={0}
            size="small"
            value={node.indexN}
            onChange={handleIndexNChange}
          />
          <Slider
            min={1}
            max={20}
            style={{ flex: 1 }}
            value={node.indexN}
            onChange={handleIndexNChange}
          />
        </div>
      )}
    </FlowCollapse>
  );
};

export default IndexN;

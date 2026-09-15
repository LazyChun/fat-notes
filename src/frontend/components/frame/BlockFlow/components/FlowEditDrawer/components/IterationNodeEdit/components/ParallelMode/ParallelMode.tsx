import React from "react";
import styles from "./ParallelMode.less";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { Switch, InputNumber, Space, Slider } from "antd";
import { When } from "react-if";

interface ParallelModeProps {
  node: LogicFlow.IterationNode;
}

const ParallelMode = (props: ParallelModeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.IterationNode>();

  // Toggle parallel mode
  const handleParallelModeChange = (checked: boolean) => {
    onUpdateNode({
      ...node,
      parallelMode: checked,
      // Set default max parallel when enabling
      parallelMax: checked ? node.parallelMax || 5 : node.parallelMax,
    });
  };

  // Update max parallel count
  const handleMaxParallelChange = (value: number | null) => {
    onUpdateNode({
      ...node,
      parallelMax: value || 1,
    });
  };

  // Validate on blur
  const handleMaxParallelBlur = () => {
    if (!node.parallelMax || node.parallelMax < 1) {
      onUpdateNode({
        ...node,
        parallelMax: 1,
      });
    }
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.iteration.parallel.title")}
      hint={i18n.text("block.flow.node.iteration.parallel.hint")}
      defaultExpand={node.parallelMode}
      suffix={
        <Switch
          size="small"
          checked={node.parallelMode ?? false}
          onChange={handleParallelModeChange}
        />
      }
    >
      <div className={styles.container}>
        <When condition={node.parallelMode}>
          <div className={styles.maxParallel}>
            <span className={styles.label}>
              {i18n.text("block.flow.node.interation.parallel.max.title")}
            </span>
            <InputNumber
              size="small"
              min={1}
              max={100}
              value={node.parallelMax}
              onChange={handleMaxParallelChange}
              onBlur={handleMaxParallelBlur}
              controls={false}
            />
            <Slider
              value={node.parallelMax}
              min={1}
              max={20}
              style={{ flex: 1 }}
              onChange={handleMaxParallelChange}
            />
          </div>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default ParallelMode;

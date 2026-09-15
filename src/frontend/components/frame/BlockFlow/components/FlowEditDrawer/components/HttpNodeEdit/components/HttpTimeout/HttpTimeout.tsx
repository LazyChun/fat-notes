import React, { useContext } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Input } from "antd";
import { FlowNodeContext } from "contexts";
import styles from "./HttpTimeout.less";

// HttpTimeout配置
const HttpTimeout = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  const handleTimeoutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Only allow numeric input
    if (value === "" || /^\d+$/.test(value)) {
      onUpdateNode({
        ...tNode,
        reqTimeLimit: value === "" ? 60 : parseInt(value, 10),
      });
    }
  };

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.timeout")}
        </Space>
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <Input
          size="small"
          value={tNode.reqTimeLimit ?? 60}
          onChange={handleTimeoutChange}
          placeholder="60"
          suffix="s"
        />
      </div>
    </FlowCollapse>
  );
};

export default HttpTimeout;

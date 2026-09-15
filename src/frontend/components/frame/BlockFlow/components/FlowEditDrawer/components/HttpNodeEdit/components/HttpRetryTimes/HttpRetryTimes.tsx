import React, { useContext } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, InputNumber } from "antd";
import { FlowNodeContext } from "contexts";
import styles from "./HttpRetryTimes.less";

// HttpRetryTimes配置
const HttpRetryTimes = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  const handleRetryChange = (value: number) => {
    onUpdateNode({
      ...tNode,
      retryCount: parseInt(String(value), 10),
    });
  };

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.retryTimes")}
        </Space>
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <InputNumber
          size="small"
          value={tNode.retryCount ?? 3}
          onChange={handleRetryChange}
          placeholder="3"
          style={{ width: "100%", flex: 1 }}
        />
      </div>
    </FlowCollapse>
  );
};

export default HttpRetryTimes;

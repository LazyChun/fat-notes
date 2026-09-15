import React, { useContext, useMemo } from "react";
import { FlowCollapse, VarParams } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Empty } from "antd";
import { Tip, Icon } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import styles from "./RequestHeader.less";
import { IconType } from "enums";
import { basic } from "utils";

// RequestHeader配置
const RequestHeader = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode, vars } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  // 更新请求头
  const handleChange = (reqHeader: LogicFlow.HttpReqParam[]) => {
    onUpdateNode({
      ...tNode,
      reqHeader,
    });
  };

  // 添加新请求头
  const handleAdd = () => {
    const newHeader: LogicFlow.HttpReqParam = {
      id: basic.uuid(),
      name: "",
      value: "",
    };
    const newReqHeader = [...(tNode?.reqHeader || []), newHeader];
    onUpdateNode({
      ...tNode,
      reqHeader: newReqHeader,
    });
  };

  const reqHeader = tNode?.reqHeader || [];

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.head")}
          <Tip
            text={i18n.text("block.flow.node.config.http.request.head.hint")}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      suffix={<Icon size={20} button type={IconType.ADD} onClick={handleAdd} />}
      clazzName={styles.container}
    >
      <div className={styles.content}>
        {reqHeader.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <VarParams
            vars={vars}
            reqParams={reqHeader}
            onChange={handleChange}
          />
        )}
      </div>
    </FlowCollapse>
  );
};

export default RequestHeader;

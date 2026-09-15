import React, { useContext } from "react";
import { FlowCollapse, VarParams } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Empty } from "antd";
import { Tip, Icon } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import styles from "./RequestParams.less";
import { IconType } from "enums";
import { basic } from "utils";

// RequestParams配置
const RequestParams = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode, vars } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  // 更新请求参数
  const handleChange = (reqParams: LogicFlow.HttpReqParam[]) => {
    onUpdateNode({
      ...tNode,
      reqParams,
    });
  };

  // 添加新参数
  const handleAdd = () => {
    const newParam: LogicFlow.HttpReqParam = {
      id: basic.uuid(),
      name: "",
      value: "",
    };
    const newReqParams = [...(tNode?.reqParams || []), newParam];
    onUpdateNode({
      ...tNode,
      reqParams: newReqParams,
    });
  };

  const reqParams = tNode?.reqParams || [];

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.params")}
          <Tip
            text={i18n.text("block.flow.node.config.http.request.params.hint")}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      suffix={<Icon size={20} button type={IconType.ADD} onClick={handleAdd} />}
      clazzName={styles.container}
    >
      <div className={styles.content}>
        {reqParams.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <VarParams
            vars={vars}
            reqParams={reqParams}
            onChange={handleChange}
          />
        )}
      </div>
    </FlowCollapse>
  );
};

export default RequestParams;

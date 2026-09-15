import React, { useContext, useMemo } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Select } from "antd";
import { Tip, VarInput } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import styles from "./ApiUrl.less";

const REQ_TYPE_OPTIONS = [
  { label: "GET", value: "get" },
  { label: "POST", value: "post" },
  { label: "PUT", value: "put" },
  { label: "DELETE", value: "delete" },
  { label: "PATCH", value: "patch" },
  { label: "HEAD", value: "head" },
];

// Api配置
const ApiUrl = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  // 从 inParams 中提取变量，过滤空值
  const vars = useMemo(() => {
    return (tNode?.inParams || [])
      .filter((param) => !!param.name)
      .map((param) => ({ id: param.id, name: param.name! }));
  }, [tNode?.inParams]);

  const handleReqTypeChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      reqType: value,
    });
  };

  const handleUrlChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      reqUrl: value,
    });
  };

  const handleImportCurl = () => {
    // TODO: 实现导入 cURL 功能
  };

  return (
    <FlowCollapse
      title={
        <Space>
          API
          <Tip text={i18n.text("block.flow.node.config.http.api.hint")}>
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <Select
          size="small"
          value={tNode?.reqType || "post"}
          onChange={handleReqTypeChange}
          options={REQ_TYPE_OPTIONS}
          className={styles.reqTypeSelect}
        />
        <VarInput
          vars={vars}
          value={tNode?.reqUrl || ""}
          onChange={handleUrlChange}
          placeholder={i18n.text(
            "block.flow.node.config.http.api.placeholder"
          )}
          height={80}
        />
      </div>
    </FlowCollapse>
  );
};

export default ApiUrl;

import React, { useContext, useMemo } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Switch, Select } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import styles from "./HttpAuth.less";
import { BearerToken, CustomAuth } from "./components";
import { When } from "react-if";

const AUTH_TYPE_OPTIONS = [
  { label: "Bearer Token", value: "bearerToken" },
  { label: "Custom", value: "custom" },
];

// HttpAuth配置
const HttpAuth = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode, vars } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  const handleEnableAuthChange = (checked: boolean) => {
    onUpdateNode({
      ...tNode,
      enableAuth: checked,
      authType: checked ? tNode.authType || "bearerToken" : tNode.authType,
    });
  };

  const handleAuthTypeChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      authType: value,
    });
  };

  const handleTokenValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({
      ...tNode,
      tokenValue: e.target.value,
    });
  };

  const handleCustomAuthKeyChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    onUpdateNode({
      ...tNode,
      customAuthKey: e.target.value,
    });
  };

  const handleCustomAuthValueChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    onUpdateNode({
      ...tNode,
      customAuthValue: e.target.value,
    });
  };

  const handleAuthAddToChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      authAddTo: value,
    });
  };

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.auth")}
          <Tip
            text={i18n.text("block.flow.node.config.http.request.auth.hint")}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      suffix={
        <Switch
          size="small"
          checked={tNode.enableAuth ?? false}
          onChange={handleEnableAuthChange}
        />
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <When condition={tNode.enableAuth}>
          <Select
            size="small"
            value={tNode.authType ?? "bearerToken"}
            onChange={handleAuthTypeChange}
            options={AUTH_TYPE_OPTIONS}
            style={{ width: "100%" }}
          />
          <When condition={tNode.authType === "bearerToken" || !tNode.authType}>
            <BearerToken
              vars={vars}
              value={tNode.tokenValue}
              onChange={handleTokenValueChange}
            />
          </When>
          <When condition={tNode.authType === "custom"}>
            <CustomAuth
              vars={vars}
              authKey={tNode.customAuthKey}
              authValue={tNode.customAuthValue}
              addTo={tNode.authAddTo}
              onKeyChange={handleCustomAuthKeyChange}
              onValueChange={handleCustomAuthValueChange}
              onAddToChange={handleAuthAddToChange}
            />
          </When>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default HttpAuth;

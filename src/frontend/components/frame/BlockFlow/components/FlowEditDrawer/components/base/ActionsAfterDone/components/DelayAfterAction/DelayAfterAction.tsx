import React, { useContext } from "react";
import { AutoComplete, Row, Col, Space } from "antd";
import { useI18n, useFlowNode } from "hooks";
import { FlowNodeContext } from "contexts";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";

const DelayAfterAction = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode();

  const options = [
    { value: "0" },
    { value: "500" },
    { value: "1000" },
    { value: "1500" },
    { value: "2000" },
    { value: "3000" },
    { value: "5000" },
    { value: "10000" },
  ];

  const handleChange = (val: string) => {
    const num = parseInt(val, 10);
    if (!isNaN(num) && num >= 0) {
      onUpdateNode({
        ...node,
        delayAfterAction: num,
      });
    } else if (val === "") {
      onUpdateNode({
        ...node,
        delayAfterAction: 0,
      });
    }
  };

  return (
    <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
      <Col>
        <Space>
          <span>{i18n.text("block.flow.node.common.delayAfterAction")}</span>
          <Tip
            title={i18n.text("block.flow.node.common.delayAfterAction.tip")}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      </Col>
      <Col>
        <Space.Compact size="small">
          <AutoComplete
            options={options}
            size="small"
            value={String(node.delayAfterAction || 0)}
            onChange={handleChange}
            style={{ width: 100 }}
          />
          <Space.Addon>ms</Space.Addon>
        </Space.Compact>
      </Col>
    </Row>
  );
};

export default DelayAfterAction;

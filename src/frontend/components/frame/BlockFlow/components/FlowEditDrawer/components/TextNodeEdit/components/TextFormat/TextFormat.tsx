import React, { useContext, useState, useRef, useEffect } from "react";
import styles from "./TextFormat.less";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { VarInput, Tip } from "components";
import { Space } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import { When } from "react-if";
import { ArrJoinPopover } from "./components";

interface TextFormatProps {
  vars: LogicFlow.VarItem[];
}

const TextFormat = (props: TextFormatProps) => {
  const { vars } = props;
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.TextNode>();
  const tNode = node as LogicFlow.TextNode;
  const [touched, setTouched] = useState(false);

  // Use ref to always get the latest node state in handleChange
  const nodeRef = useRef(tNode);
  useEffect(() => {
    nodeRef.current = tNode;
  }, [tNode]);

  const handleChange = (value: string) => {
    if (!touched) {
      setTouched(true);
    }
    // Use nodeRef.current to get the latest node state, preserving inParams
    onUpdateNode({
      ...nodeRef.current,
      text: value,
    });
  };

  const textValue = tNode?.text || "";
  const hasError = !textValue;
  const showError = touched && hasError;

  return (
    <FlowCollapse
      title={
        <Space className={styles.title}>
          {i18n.text("block.flow.node.config.text.input.textFormat")}
          <Tip
            text={i18n.text(
              "block.flow.node.config.text.input.textFormat.hint"
            )}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      suffix={<ArrJoinPopover />}
    >
      <div className={styles.content}>
        <VarInput
          vars={vars}
          value={textValue}
          onChange={handleChange}
          status={showError ? "error" : undefined}
          placeholder={i18n.text(
            "block.flow.node.config.text.input.textFormat.placeholder"
          )}
        />
        <When condition={showError}>
          <div className={styles.error}>
            {i18n.text("block.flow.node.config.text.input.textFormat.empty")}
          </div>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default TextFormat;

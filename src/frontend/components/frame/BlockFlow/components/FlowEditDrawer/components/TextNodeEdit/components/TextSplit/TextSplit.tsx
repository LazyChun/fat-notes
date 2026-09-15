import React, { useContext, useMemo } from "react";
import styles from "./TextSplit.less";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { AutoComplete, Space } from "antd";
import { FlowNodeContext } from "contexts";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";

const TextSplit = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.TextNode>();
  const tNode = node as LogicFlow.TextNode;

  const options = useMemo(
    () => [
      {
        value: "\\n",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.newline"
        ),
      },
      {
        value: "\\t",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.tab"
        ),
      },
      {
        value: "\u3002",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.period"
        ),
      },
      {
        value: ",",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.comma"
        ),
      },
      {
        value: ";",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.semicolon"
        ),
      },
      {
        value: " ",
        label: i18n.text(
          "block.flow.node.config.text.input.textSplit.option.space"
        ),
      },
    ],
    [i18n.locale]
  );

  const handleChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      textSplit: value,
    });
  };

  return (
    <FlowCollapse
      defaultExpand={false}
      clazzName={styles.container}
      title={
        <Space className={styles.title}>
          {i18n.text("block.flow.node.config.text.input.textSplit.title")}
          <Tip
            text={i18n.text(
              "block.flow.node.config.text.input.textSplit.hint"
            )}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
    >
      <AutoComplete
        value={tNode?.textSplit || ""}
        options={options}
        className={styles.input}
        size="small"
        onChange={handleChange}
        placeholder={i18n.text(
          "block.flow.node.config.text.input.textSplit.placeholder"
        )}
        style={{ width: "100%" }}
      />
    </FlowCollapse>
  );
};

export default TextSplit;

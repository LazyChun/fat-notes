import React from "react";
import styles from "./MsgSendContent.less";
import { FlowCollapse } from "../../../base";
import { useI18n } from "hooks";
import { Space, Input, Button, Select } from "antd";
import { Icon, VarInput, CronSecondSelector } from "components";
import { IconType } from "enums";
import { When } from "react-if";
import { basic } from "utils";

interface MsgSendConentProps {
  vars: LogicFlow.VarItem[];
  node: LogicFlow.MsgSendNode;
  onUpdateNode: (node: LogicFlow.MsgSendNode) => void;
}

const MsgSendConent = (props: MsgSendConentProps) => {
  const { vars, node, onUpdateNode } = props;
  const i18n = useI18n();

  // Handle trigger change
  const handleTriggerChange = (value: string) => {
    const updatedNode = {
      ...node,
      msgSendTrigger: value as "varsChange" | "interval",
    };
    // Set default interval when switching to interval mode (every 3 seconds)
    if (value === "interval" && !node?.cron) {
      updatedNode.cron = "*/3 * * * * *";
    }
    onUpdateNode(updatedNode);
  };

  // Handle cron change
  const handleCronChange = (value: string) => {
    onUpdateNode({
      ...node,
      cron: value,
    });
  };

  // Handle content change
  const handleContentChange = (value: string) => {
    onUpdateNode({
      ...node,
      msgContent: value,
    });
  };

  // 修改code
  const hanldeCodeChange = (code: string) => {
    onUpdateNode({
      ...node,
      msgCode: code,
    });
  };

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.config.msgSend.content.title")}
    >
      <div className={styles.container}>
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.msgSend.code.title")}
          </span>
          <Space.Compact className={styles.inputGroup}>
            <Input
              size="small"
              placeholder={i18n.text(
                "block.flow.node.config.msgSend.code.placeholder"
              )}
              onChange={(e) => hanldeCodeChange(e.target.value)}
              value={node.msgCode}
            />
            <Button
              size="small"
              onClick={() => hanldeCodeChange(basic.uuid(6))}
            >
              {i18n.text("block.flow.node.config.msgSend.code.create")}
            </Button>
          </Space.Compact>
          <Icon
            onClick={() => $.copy(node.msgCode)}
            size={16}
            button
            type={IconType.COPY}
          />
        </div>
        <div className={styles.column}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.msgSend.conent")}
          </span>
          <VarInput
            value={node?.msgContent}
            vars={vars}
            placeholder={i18n.text(
              "block.flow.node.config.msgSend.content.placeholder"
            )}
            onChange={handleContentChange}
          />
        </div>
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.msgSend.trigger")}
          </span>
          <Select
            value={node?.msgSendTrigger}
            size="small"
            className={styles.select}
            onChange={handleTriggerChange}
          >
            <Select.Option value={"varsChange"}>
              {i18n.text("block.flow.node.config.msgSend.trigger.varsChange")}
            </Select.Option>
            <Select.Option value={"interval"}>
              {i18n.text("block.flow.node.config.msgSend.trigger.interval")}
            </Select.Option>
          </Select>
        </div>
        <When condition={node?.msgSendTrigger === "interval"}>
          <div className={styles.column}>
            <span className={styles.label}>
              {i18n.text("block.flow.node.config.msgSend.interval.title")}
            </span>
            <CronSecondSelector
              value={node?.cron || "*/3 * * * * *"}
              onChange={handleCronChange}
            />
          </div>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default MsgSendConent;

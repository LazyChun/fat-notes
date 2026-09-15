import React, { useContext, useMemo } from "react";
import styles from "./OutDisplayMode.less";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FlowNodeContext } from "contexts";

// 输出展示模式配置
const OutDisplayMode = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.OutNode>();
  const tNode = node as LogicFlow.OutNode;

  // 展示模式选项
  const displayModeOptions = useMemo(() => {
    return [
      {
        value: "none",
        label: i18n.text("block.flow.node.config.output.displayMode.none"),
      },
      {
        value: "modal",
        label: i18n.text("block.flow.node.config.output.displayMode.modal"),
      },
      {
        value: "drawer",
        label: i18n.text("block.flow.node.config.output.displayMode.drawer"),
      },
      {
        value: "message",
        label: i18n.text("block.flow.node.config.output.displayMode.message"),
      },
      {
        value: "notification",
        label: i18n.text(
          "block.flow.node.config.output.displayMode.notification"
        ),
      },
    ];
  }, [i18n]);

  const handleDisplayModeChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      displayMode: value,
    });
  };

  return (
    <div className={styles.container}>
      <span className={styles.label}>
        {i18n.text("block.flow.node.config.output.displayMode.title")}
      </span>
      <Select
        size="small"
        value={tNode?.displayMode || "none"}
        onChange={handleDisplayModeChange}
        options={displayModeOptions}
        className={styles.select}
        placeholder={i18n.text(
          "block.flow.node.config.output.displayMode.placeholder"
        )}
      />
    </div>
  );
};

export default OutDisplayMode;

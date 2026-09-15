import React, { useContext, useMemo } from "react";
import styles from "./OutType.less";
import { Select } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FlowNodeContext } from "contexts";

interface OutTypeProps {
  inParams?: LogicFlow.InParams;
}

// 输出类型配置
const OutType = (props: OutTypeProps) => {
  const { inParams = [] } = props;
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.OutNode>();
  const tNode = node as LogicFlow.OutNode;

  // 检查inParams中是否存在dataType包含file的参数
  const hasFileType = useMemo(() => {
    return inParams.some((param) =>
      param.dataType?.toLowerCase().includes("file")
    );
  }, [inParams]);

  // 输出类型选项
  const typeOptions = useMemo(() => {
    const options = [
      {
        value: "text",
        label: i18n.text("block.flow.node.config.output.type.text"),
      },
      {
        value: "csv",
        label: i18n.text("block.flow.node.config.output.type.csv"),
      },
      {
        value: "xls",
        label: i18n.text("block.flow.node.config.output.type.xls"),
      },
      {
        value: "img",
        label: i18n.text("block.flow.node.config.output.type.img"),
        disabled: !hasFileType,
      },
      {
        value: "file",
        label: i18n.text("block.flow.node.config.output.type.file"),
        disabled: !hasFileType,
      },
    ];
    return options;
  }, [i18n, hasFileType]);

  const handleTypeChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      contentType: value,
      textContent: undefined,
    });
  };

  return (
    <div className={styles.container}>
      <span className={styles.label}>
        {i18n.text("block.flow.node.config.output.type.title")}
      </span>
      <Select
        size="small"
        value={tNode?.contentType || "text"}
        onChange={handleTypeChange}
        options={typeOptions}
        className={styles.select}
        placeholder={i18n.text(
          "block.flow.node.config.output.type.placeholder"
        )}
      />
    </div>
  );
};

export default OutType;

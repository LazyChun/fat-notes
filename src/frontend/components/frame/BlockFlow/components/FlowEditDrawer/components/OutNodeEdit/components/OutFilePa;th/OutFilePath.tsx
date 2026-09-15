import React, { useContext } from "react";
import styles from "./OutFilePath.less";
import { Button, Input, Space } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFlowNode, useI18n } from "hooks";
import { FlowNodeContext } from "contexts";

// 输出文件路径配置
const OutFilePath = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.OutNode>();
  const tNode = node as LogicFlow.OutNode;

  // 选择文件夹
  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({
          ...tNode,
          filePath: result.data.path,
        });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  // 手动修改路径
  const handlePathChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({
      ...tNode,
      filePath: e.target.value,
    });
  };

  return (
    <div className={styles.container}>
      <span className={styles.label}>
        {i18n.text("block.flow.node.config.output.filePath.title")}
      </span>
      <div className={styles.inputWrap}>
        <Input
          size="small"
          value={tNode?.filePath || ""}
          onChange={handlePathChange}
          placeholder={i18n.text(
            "block.flow.node.config.output.filePath.placeholder"
          )}
          className={styles.pathInput}
          title={tNode?.filePath || ""}
        />
        <Button
          size="small"
          icon={<FolderOpenOutlined />}
          onClick={handleSelectFolder}
          className={styles.selectBtn}
        >
          {i18n.text("block.flow.node.config.output.filePath.select")}
        </Button>
      </div>
    </div>
  );
};

export default OutFilePath;

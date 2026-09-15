import React from "react";
import styles from "./LogOutput.less";
import { VarInput, EasyVarInput } from "components";
import { Input, Button } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FolderOpenOutlined } from "@ant-design/icons";
import { FlowCollapse } from "../../../base";

interface LogOutputProps {
  vars: LogicFlow.VarItem[];
  node: LogicFlow.LogNode;
}

const LogOutput = (props: LogOutputProps) => {
  const { vars, node } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode<LogicFlow.LogNode>();

  // 选择文件夹
  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, logFilePath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  // 手动修改路径
  const handlePathChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ id: node.id, logFilePath: e.target.value });
  };

  // 修改日志内容
  const handleContentChange = (value: string) => {
    onUpdateNode({ id: node.id, logContent: value });
  };

  // 修改日志名称
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ id: node.id, logName: e.target.value });
  };
  return (
    <FlowCollapse
      defaultExpand={true}
      title={i18n.text("block.flow.node.config.log.output.title")}
    >
      <div className={styles.container}>
        <div className={styles.section}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.log.content.title")}
          </span>
          <VarInput
            vars={[{ id: "LOG_TIME", name: "LOG_TIME" }].concat(vars)}
            value={node?.logContent || ""}
            onChange={handleContentChange}
            placeholder={i18n.text(
              "block.flow.node.config.log.content.placeholder"
            )}
          />
        </div>
        <div className={styles.folderPath}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.output.filePath.title")}
          </span>
          <div className={styles.inputWrap}>
            <Input
              size="small"
              value={node?.logFilePath || ""}
              onChange={handlePathChange}
              placeholder={i18n.text(
                "block.flow.node.config.output.filePath.placeholder"
              )}
              className={styles.pathInput}
              title={node?.logFilePath || ""}
            />
            <Button
              size="small"
              icon={<FolderOpenOutlined />}
              className={styles.selectBtn}
              onClick={handleSelectFolder}
            >
              {i18n.text("block.flow.node.config.output.filePath.select")}
            </Button>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.log.name.title")}
          </span>
          <EasyVarInput
            vars={vars}
            size="small"
            value={node?.logName || ""}
            onChange={handleNameChange}
            placeholder={i18n.text(
              "block.flow.node.config.log.name.title.placeholder"
            )}
          />
        </div>
      </div>
    </FlowCollapse>
  );
};

export default LogOutput;

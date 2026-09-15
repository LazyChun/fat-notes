import React, { useMemo } from "react";
import styles from "./AudioPathInput.less";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, EasyVarInput } from "components";
import { Button, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

const AudioPathInput = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.AudioTranscodeNode>();

  const handleSelectFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, audioPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件失败:", error);
    }
  };

  const value = useMemo(() => (node.audioPath || ""), [node.audioPath]);

  return (
    <FatForm.Item label={i18n.text("block.flow.node.audioTranscode.audioPath")}>
      <div className={styles.row}>
        <div className={styles.input}>
          <EasyVarInput
            vars={vars}
            size="small"
            value={value}
            onChange={(e) => onUpdateNode({ id: node.id, audioPath: e.target.value })}
            placeholder={i18n.text("block.flow.node.audioTranscode.audioPath.placeholder")}
          />
        </div>
        <Tooltip title={i18n.text("block.flow.node.audioTranscode.audioPath.select")}>
          <Button size="small" icon={<FolderOpenOutlined />} onClick={handleSelectFile} />
        </Tooltip>
      </div>
    </FatForm.Item>
  );
};

export default AudioPathInput;


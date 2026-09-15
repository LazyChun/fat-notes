import React, { useMemo } from "react";
import styles from "./OutputAudioPathInput.less";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, EasyVarInput } from "components";
import { Button, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

const OutputAudioPathInput = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.AudioTranscodeNode>();

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, outputAudioPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  const value = useMemo(() => node.outputAudioPath || "", [node.outputAudioPath]);

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.audioTranscode.outputAudioPath")}
    >
      <div className={styles.row}>
        <div className={styles.input}>
          <EasyVarInput
            vars={vars}
            size="small"
            value={value}
            onChange={(e) =>
              onUpdateNode({ id: node.id, outputAudioPath: e.target.value })
            }
            placeholder={i18n.text(
              "block.flow.node.audioTranscode.outputAudioPath.placeholder",
            )}
          />
        </div>
        <Tooltip
          title={i18n.text(
            "block.flow.node.audioTranscode.outputAudioPath.selectFolder",
          )}
        >
          <Button
            size="small"
            icon={<FolderOpenOutlined />}
            onClick={handleSelectFolder}
          />
        </Tooltip>
      </div>
    </FatForm.Item>
  );
};

export default OutputAudioPathInput;


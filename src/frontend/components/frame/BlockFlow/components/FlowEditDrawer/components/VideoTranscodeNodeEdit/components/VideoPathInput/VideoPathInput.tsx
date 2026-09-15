import React, { useMemo } from "react";
import styles from "./VideoPathInput.less";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, EasyVarInput } from "components";
import { Button, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

const VideoPathInput = () => {
  const i18n = useI18n();
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.VideoTranscodeNode>();

  const handleSelectFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, videoPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件失败:", error);
    }
  };

  const value = useMemo(() => (node.videoPath || ""), [node.videoPath]);

  return (
    <FatForm.Item label={i18n.text("block.flow.node.videoTranscode.videoPath")}>
      <div className={styles.row}>
        <div className={styles.input}>
          <EasyVarInput
            vars={vars}
            size="small"
            value={value}
            onChange={(e) => onUpdateNode({ id: node.id, videoPath: e.target.value })}
            placeholder={i18n.text("block.flow.node.videoTranscode.videoPath.placeholder")}
          />
        </div>
        <Tooltip title={i18n.text("block.flow.node.videoTranscode.videoPath.select")}>
          <Button size="small" icon={<FolderOpenOutlined />} onClick={handleSelectFile} />
        </Tooltip>
      </div>
    </FatForm.Item>
  );
};

export default VideoPathInput;


import React from "react";
import { Button, Input } from "antd";
import { DeleteOutlined, UploadOutlined } from "@ant-design/icons";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse, FrameStyleEdit, BlockLine } from "../base";
import styles from "./DrawingBoardNodeEdit.less";

interface DrawingBoardNodeEditProps {}

const DrawingBoardNodeEdit: React.FC<DrawingBoardNodeEditProps> = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.DrawingBoardNode>();
  const i18n = useI18n();
  const tNode = node;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ ...tNode, drawImage: e.target.value } as LogicFlow.DrawingBoardNode);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onUpdateNode({ ...tNode, drawImage: dataUrl } as LogicFlow.DrawingBoardNode);
    };
    reader.readAsDataURL(file);
  };

  const handleClearImage = () => {
    onUpdateNode({ ...tNode, drawImage: undefined } as LogicFlow.DrawingBoardNode);
  };

  return (
    <div className={styles.container}>
      <FlowCollapse
        title={i18n.text("block.flow.node.drawingBoard.image")}
        defaultExpand
      >
        {tNode?.drawImage ? (
          <div className={styles.imagePreview}>
            <img src={tNode.drawImage} alt="drawing" className={styles.preview} />
            <div className={styles.imageActions}>
              <label className={styles.uploadLabel}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className={styles.fileInput}
                />
                <Button size="small" icon={<UploadOutlined />}>
                  {i18n.text("block.flow.node.drawingBoard.replace")}
                </Button>
              </label>
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={handleClearImage}
              >
                {i18n.text("block.flow.node.drawingBoard.clear")}
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.uploadArea}>
            <label className={styles.uploadLabel}>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className={styles.fileInput}
              />
              <Button size="small" icon={<UploadOutlined />}>
                {i18n.text("block.flow.node.drawingBoard.upload")}
              </Button>
            </label>
          </div>
        )}
        <div className={styles.urlRow}>
          <Input
            size="small"
            value={tNode?.drawImage || ""}
            onChange={handleImageChange}
            placeholder="https://... 或 data:image/..."
          />
        </div>
        <div className={styles.tip}>
          {i18n.text("block.flow.node.drawingBoard.tip")}
        </div>
      </FlowCollapse>
      <BlockLine />
      <FrameStyleEdit<LogicFlow.DrawingBoardNode> showBgColor />
    </div>
  );
};

export default DrawingBoardNodeEdit;

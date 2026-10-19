/**
 * 图片 URL / 本地上传配置
 *
 * @author AgentCode
 * @date 2026-10-19
 */
import React, { useRef, useState } from "react";
import { Button, Input } from "antd";
import { DeleteOutlined, UploadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import styles from "./ImageUrlUpload.less";

interface ImageUrlUploadProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  tip?: string;
  placeholder?: string;
}

const ImageUrlUpload: React.FC<ImageUrlUploadProps> = (props) => {
  const { value, onChange, tip, placeholder } = props;
  const i18n = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const readFile = (file: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    readFile(file);
  };

  const handleClear = () => {
    onChange(undefined);
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    onChange(next ? next : undefined);
  };

  return (
    <div className={styles.container}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className={styles.fileInput}
        onChange={handleFileChange}
      />
      {value ? (
        <div className={styles.previewWrap}>
          <img src={value} alt="preview" className={styles.preview} />
          <div className={styles.actions}>
            <Button
              size="small"
              icon={<UploadOutlined />}
              onClick={handlePickFile}
            >
              {i18n.text("block.flow.node.drawingBoard.replace")}
            </Button>
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={handleClear}
            >
              {i18n.text("block.flow.node.drawingBoard.clear")}
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.dropzone}${dragging ? ` ${styles.dragging}` : ""}`}
          onClick={handlePickFile}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            const file = e.dataTransfer?.files?.[0];
            if (file) readFile(file);
          }}
        >
          <UploadOutlined className={styles.dropIcon} />
          <div className={styles.dropText}>
            {i18n.text("block.flow.node.drawingBoard.upload")}
          </div>
          <div className={styles.dropHint}>
            {i18n.text("block.flow.node.imageUpload.dropHint")}
          </div>
        </div>
      )}
      <Input
        size="small"
        value={value || ""}
        onChange={handleUrlChange}
        placeholder={
          placeholder || i18n.text("block.flow.node.imageUpload.urlPlaceholder")
        }
        allowClear
      />
      {tip ? <div className={styles.tip}>{tip}</div> : null}
    </div>
  );
};

export default ImageUrlUpload;

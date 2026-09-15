import React from "react";
import { FatForm } from "components";
import { Upload, Button, message } from "antd";
import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";
import type { UploadRequestOption as RcCustomRequestOptions } from "@rc-component/upload/lib/interface";
import axios from "axios";
import { getServerBase } from "@/utils/serverInfo";
import "./LogoField.less";

interface UploadImgResp {
  refKey: string;
}

interface LogoFieldProps {
  logoPath?: string;
  onChangeLogoPath: (nextLogoPath: string | undefined) => void;
}

const LogoField: React.FC<LogoFieldProps> = (props) => {
  const { logoPath, onChangeLogoPath } = props;

  const logoRefKey = (logoPath || "").trim();
  const logoUrl = logoRefKey
    ? `${getServerBase()}/app/fileRef/getImg?refKey=${encodeURIComponent(logoRefKey)}`
    : null;

  const clearCurrentRefKey = async () => {
    if (!logoRefKey) return;
    await $.post("app/fileRef/clearImgRef", { refKey: logoRefKey });
  };

  const handleUpload = async (
    options: RcCustomRequestOptions<UploadImgResp>,
  ) => {
    const { file, onSuccess, onError } = options;

    const uploadFile = file as File;
    if (uploadFile.size > 1024 * 1024) {
      message.error("Image must be smaller than 1MB!");
      onError?.(new Error("Size limit exceeded"));
      return;
    }

    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      await clearCurrentRefKey();
      const resp = await axios.post<Resp<UploadImgResp>>(
        getServerBase() + "/app/fileRef/uploadImg",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      );

      const nextRefKey = resp.data?.data?.refKey;
      if (resp.data?.isOk && nextRefKey) {
        onChangeLogoPath(nextRefKey);
        onSuccess?.({ refKey: nextRefKey });
        message.success("Upload successful");
      } else {
        message.error(resp.data?.message || "Upload failed");
        onError?.(new Error(resp.data?.message || "Upload failed"));
      }
    } catch (err) {
      message.error("Upload failed");
      onError?.(err instanceof Error ? err : new Error("Upload failed"));
    }
  };

  const handleDeleteLogo = async () => {
    await clearCurrentRefKey();
    onChangeLogoPath(undefined);
  };

  return (
    <FatForm.Item label="Logo">
      <div className="logo-field">
        {logoUrl && (
          <img
            src={logoUrl}
            alt="logo"
            style={{
              width: 32,
              height: 32,
              objectFit: "contain",
              border: "1px solid #eee",
              borderRadius: 4,
            }}
          />
        )}
        <Upload
          name="file"
          showUploadList={false}
          customRequest={handleUpload}
          accept="image/*"
        >
          <Button icon={<UploadOutlined />}>Upload</Button>
        </Upload>
        {logoUrl && (
          <Button
            icon={<DeleteOutlined />}
            onClick={handleDeleteLogo}
            type="text"
            danger
          />
        )}
      </div>
    </FatForm.Item>
  );
};

export default LogoField;

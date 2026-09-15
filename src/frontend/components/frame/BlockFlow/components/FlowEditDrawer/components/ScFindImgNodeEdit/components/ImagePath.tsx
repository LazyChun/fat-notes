import React, { useMemo, useRef, useState } from "react";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Button, Space } from "antd";
import axios from "axios";
import { getServerBase } from "@/utils/serverInfo";

const ImagePath = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindImgNode>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const vars = useMemo(() => {
    return (node.inParams || []).map((p) => ({
      id: p.id,
      name: p.name,
    }));
  }, [node.inParams]);

  const previewSrc = useMemo(() => {
    const key =
      (node.imagePath || "").trim() || (node.imageRefKey || "").trim();
    if (!key) return "";
    return `${getServerBase()}/app/fileRef/getImg?refKey=${encodeURIComponent(key)}`;
  }, [node.imagePath, node.imageRefKey]);

  const clearCurrentRefKey = async () => {
    const refKey = (node.imageRefKey || "").trim();
    if (!refKey) return;
    await $.post("app/fileRef/clearImgRef", { refKey });
  };

  const setRefKeyPreview = async (refKey: string) => {
    onUpdateNode({
      id: node.id,
      imageRefKey: refKey,
      imagePath: undefined,
    });
  };

  const uploadImageFile = async (file: File) => {
    if (!file) return;

    await clearCurrentRefKey();

    const form = new FormData();
    form.append("file", file);
    const resp = await axios.post<Resp<{ refKey: string }>>(
      getServerBase() + "/app/fileRef/uploadImg",
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    if (!resp?.data?.isOk || !resp?.data?.data?.refKey) {
      $.error(resp?.data?.message || "error");
      return;
    }
    await setRefKeyPreview(resp.data.data.refKey);
  };

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handlePickFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await uploadImageFile(file);
  };

  const handleScreenshot = async () => {
    const regionResp = await $.get<LogicFlow.ScRegion>(
      "/pickScreenRegion/master?timeout=60",
    );
    if (!regionResp?.isOk || !regionResp.data) {
      return;
    }

    await clearCurrentRefKey();
    const uploadResp = await $.post<{ refKey: string }>(
      "app/fileRef/screenshotImg",
      { region: regionResp.data },
    );
    if (!uploadResp?.isOk || !uploadResp?.data?.refKey) {
      $.error(uploadResp?.message || "error");
      return;
    }
    await setRefKeyPreview(uploadResp.data.refKey);
  };

  const handleChangeImagePath = async (v: string) => {
    const hasRefKey = Boolean((node.imageRefKey || "").trim());
    if (hasRefKey) {
      await clearCurrentRefKey();
    }
    onUpdateNode({
      id: node.id,
      imageRefKey: undefined,
      imagePath: v,
    });
  };

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scFindImg.imagePath")}
    >
      <Space orientation="vertical" style={{ width: "100%" }}>
        <div
          style={{
            minHeight: 100,
            background: "#333",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: `1px dashed ${dragging ? "#52c41a" : "#434343"}`,
            borderRadius: 4,
            cursor: "pointer",
          }}
          onClick={handleScreenshot}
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
          onDrop={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            const file = e.dataTransfer?.files?.[0];
            if (!file) return;
            await uploadImageFile(file);
          }}
        >
          {previewSrc ? (
            <img
              src={previewSrc}
              alt="preview"
              style={{ maxWidth: "100%", maxHeight: 200 }}
            />
          ) : (
            <Space>
              <Button
                size="small"
                icon={<span className="anticon">📷</span>}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleScreenshot();
                }}
              >
                {i18n.text("block.flow.node.config.scFindImg.screenshot")}
              </Button>
              <Button
                size="small"
                icon={<span className="anticon">🖼️</span>}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handlePickFile();
                }}
              >
                {i18n.text("block.flow.node.config.scFindImg.importImage")}
              </Button>
            </Space>
          )}
        </div>
        <Space>
          <Button
            icon={<span className="anticon">📷</span>}
            onClick={handleScreenshot}
          >
            {i18n.text("block.flow.node.config.scFindImg.screenshot")}
          </Button>
          <Button
            icon={<span className="anticon">🖼️</span>}
            onClick={handlePickFile}
          >
            {i18n.text("block.flow.node.config.scFindImg.importImage")}
          </Button>
        </Space>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handlePickFileChange}
        />
        <VarInput
          value={node.imagePath || ""}
          onChange={handleChangeImagePath}
          placeholder={i18n.text(
            "block.flow.node.config.scFindImg.imagePath.placeholder",
          )}
          vars={vars}
        />
      </Space>
    </FatForm.Item>
  );
};

export default ImagePath;

import React, { useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { Button, Input, message, Radio, Select } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  isImageFile,
  probeImage,
  resolvePicSrc,
  uploadImageFile,
} from "@/utils/picCard";
import {
  BlockName,
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
} from "../Common";
import { FatForm } from "components";
import styles from "./PicDisplay.less";

const PicDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const conf = currentBlock?.options?.pic;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState(conf?.url || "");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reading, setReading] = useState(false);
  const previewSrc = resolvePicSrc(conf);

  useEffect(() => {
    setUrlDraft(conf?.url || "");
  }, [conf?.url]);

  const patch = (value: Partial<BlockOptions.Image>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.pic",
        value: {
          mode: "preview",
          fit: "contain",
          opacity: 1,
          ...conf,
          ...value,
        },
      }),
    );
  };

  const uploadFile = async (file: File) => {
    if (!isImageFile(file)) {
      message.warning(i18n.text("block.pic.drop.notImage"));
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadImageFile(file);
      patch({
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        fileName: file.name,
        url: undefined,
      });
      setUrlDraft("");
    } catch (error) {
      console.error(error);
      message.error(i18n.text("block.pic.config.uploadFailed"));
    } finally {
      setUploading(false);
    }
  };

  const readUrl = async () => {
    const url = urlDraft.trim();
    if (!url) {
      patch({ url: undefined });
      return;
    }
    setReading(true);
    const ok = await probeImage(url);
    setReading(false);
    if (!ok) {
      message.error(i18n.text("block.pic.config.readFailed"));
      return;
    }
    patch({
      url,
      cacheKey: undefined,
      ext: undefined,
      fileName: undefined,
    });
  };

  const mode = conf?.mode === "decorate" ? "decorate" : "preview";
  const fit = conf?.fit || "contain";

  return (
    <div className={styles.container}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.pic.config.source")}
              </DisplayHighLight>
            }
          >
            <input
              ref={fileInputRef}
              className={styles.fileInput}
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  void uploadFile(file);
                }
              }}
            />
            <div
              className={classNames(styles.picker, {
                [styles.dragging]: dragging,
              })}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(false);
                const file = event.dataTransfer.files?.[0];
                if (file) {
                  void uploadFile(file);
                }
              }}
            >
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={conf?.fileName || "image"}
                  className={styles.preview}
                />
              ) : (
                <>
                  <UploadOutlined />
                  <div className={styles.pickText}>
                    {uploading
                      ? i18n.text("block.pic.config.reading")
                      : i18n.text("block.pic.config.upload")}
                  </div>
                  <div className={styles.pickHint}>
                    {i18n.text("block.pic.config.uploadHint")}
                  </div>
                </>
              )}
            </div>
            {previewSrc ? (
              <div className={styles.actions}>
                <Button
                  size="small"
                  loading={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {i18n.text("block.pic.config.replace")}
                </Button>
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    patch({
                      url: undefined,
                      cacheKey: undefined,
                      ext: undefined,
                      fileName: undefined,
                    });
                    setUrlDraft("");
                  }}
                >
                  {i18n.text("block.pic.config.clear")}
                </Button>
              </div>
            ) : null}
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.pic.config.url")}
              </DisplayHighLight>
            }
          >
            <div className={styles.urlRow}>
              <Input
                allowClear
                value={urlDraft}
                placeholder={i18n.text("block.pic.config.url.placeholder")}
                onChange={(event) => setUrlDraft(event.target.value)}
                onPressEnter={() => {
                  void readUrl();
                }}
              />
              <Button loading={reading} onClick={() => void readUrl()}>
                {i18n.text("block.pic.config.read")}
              </Button>
            </div>
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.pic.config.mode")}
                </DisplayHighLight>
              }
            >
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                value={mode}
                options={[
                  {
                    value: "preview",
                    label: i18n.text("block.pic.config.mode.preview"),
                  },
                  {
                    value: "decorate",
                    label: i18n.text("block.pic.config.mode.decorate"),
                  },
                ]}
                onChange={(event) =>
                  patch({ mode: event.target.value as BlockOptions.ImageMode })
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.pic.config.fit")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={fit}
                options={[
                  {
                    value: "contain",
                    label: i18n.text("block.pic.config.fit.contain"),
                  },
                  {
                    value: "cover",
                    label: i18n.text("block.pic.config.fit.cover"),
                  },
                  {
                    value: "fill",
                    label: i18n.text("block.pic.config.fit.fill"),
                  },
                ]}
                onChange={(value) =>
                  patch({ fit: value as BlockOptions.ImageFit })
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default PicDisplay;

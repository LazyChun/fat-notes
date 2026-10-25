import React, { useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { Button, Input, message, Select, Switch } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  isAcceptableVideoUrl,
  isVideoFile,
  normalizeVideoUrl,
  parseVideoEmbed,
  resolveVideoSrc,
  uploadVideoFile,
  videoTooLarge,
} from "@/utils/videoCard";
import {
  BlockName,
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
} from "../Common";
import { FatForm } from "components";
import styles from "./VideoDisplay.less";

const VideoDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const conf = currentBlock?.options?.video;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState(conf?.url || "");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const previewSrc = resolveVideoSrc(conf);
  const embed = !conf?.cacheKey ? parseVideoEmbed(conf?.url) : null;

  useEffect(() => {
    setUrlDraft(conf?.url || "");
  }, [conf?.url]);

  const patch = (value: Partial<BlockOptions.Video>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.video",
        value: {
          fit: "contain",
          autoplay: false,
          loop: false,
          muted: false,
          ...conf,
          ...value,
        },
      }),
    );
  };

  const uploadFile = async (file: File) => {
    if (uploading) {
      return;
    }
    if (!isVideoFile(file)) {
      message.warning(i18n.text("block.video.config.notVideo"));
      return;
    }
    if (!file.size || videoTooLarge(file)) {
      message.error(i18n.text("block.video.config.tooLarge"));
      return;
    }
    setUploading(true);
    setUploadPercent(0);
    try {
      const uploaded = await uploadVideoFile(file, setUploadPercent);
      patch({
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        fileName: file.name,
        url: undefined,
      });
      setUrlDraft("");
    } catch (error) {
      console.error(error);
      message.error(i18n.text("block.video.config.uploadFailed"));
    } finally {
      setUploading(false);
    }
  };

  const applyUrl = () => {
    const url = normalizeVideoUrl(urlDraft);
    if (!url) {
      patch({ url: undefined });
      return;
    }
    if (!isAcceptableVideoUrl(url)) {
      message.error(i18n.text("block.video.config.invalidUrl"));
      return;
    }
    setUrlDraft(url);
    patch({
      url,
      cacheKey: undefined,
      ext: undefined,
      fileName: undefined,
    });
  };

  const fit = conf?.fit || "contain";
  const hasSource = !!previewSrc || !!embed;

  return (
    <div>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.video.config.source")}
              </DisplayHighLight>
            }
          >
            <input
              ref={fileInputRef}
              className={styles.fileInput}
              type="file"
              accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.ogv,.mov,.m4v"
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
              onClick={() => {
                if (!uploading) {
                  fileInputRef.current?.click();
                }
              }}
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
                <video
                  className={styles.preview}
                  src={previewSrc}
                  muted
                  preload="metadata"
                />
              ) : (
                <>
                  <UploadOutlined />
                  <div className={styles.pickText}>
                    {uploading
                      ? i18n.text("block.video.config.uploading", {
                          percent: uploadPercent,
                        })
                      : i18n.text("block.video.config.upload")}
                  </div>
                  <div className={styles.pickHint}>
                    {i18n.text("block.video.config.uploadHint")}
                  </div>
                </>
              )}
            </div>
            {conf?.fileName ? (
              <div className={styles.fileName}>{conf.fileName}</div>
            ) : null}
            {hasSource ? (
              <div className={styles.actions}>
                <Button
                  size="small"
                  loading={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {i18n.text("block.video.config.replace")}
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
                  {i18n.text("block.video.config.clear")}
                </Button>
              </div>
            ) : null}
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.video.config.url")}
              </DisplayHighLight>
            }
          >
            <div className={styles.urlRow}>
              <Input
                allowClear
                value={urlDraft}
                placeholder={i18n.text("block.video.config.url.placeholder")}
                onChange={(event) => setUrlDraft(event.target.value)}
                onPressEnter={applyUrl}
              />
              <Button onClick={applyUrl}>
                {i18n.text("block.video.config.read")}
              </Button>
            </div>
            {conf?.url && !conf.cacheKey ? (
              <div className={styles.hint}>
                {embed
                  ? i18n.text("block.video.config.embed")
                  : i18n.text("block.video.config.direct")}
              </div>
            ) : null}
          </FatForm.Item>

          {embed ? null : (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.video.config.fit")}
                  </DisplayHighLight>
                }
              >
                <Select
                  style={{ width: 240 }}
                  value={fit}
                  options={[
                    {
                      value: "contain",
                      label: i18n.text("block.video.config.fit.contain"),
                    },
                    {
                      value: "cover",
                      label: i18n.text("block.video.config.fit.cover"),
                    },
                    {
                      value: "fill",
                      label: i18n.text("block.video.config.fit.fill"),
                    },
                  ]}
                  onChange={(value) =>
                    patch({ fit: value as BlockOptions.VideoFit })
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          )}

          <DisplayBox>
            <FatForm.Item
              colon={false}
              label={
                <DisplayHighLight>
                  {i18n.text("block.video.config.autoplay")}
                </DisplayHighLight>
              }
            >
              <Switch
                size="small"
                checked={!!conf?.autoplay}
                onChange={(checked) => patch({ autoplay: checked })}
              />
            </FatForm.Item>
            <div className={styles.hint}>
              {i18n.text("block.video.config.autoplay.hint")}
            </div>
            <FatForm.Item
              colon={false}
              label={
                <DisplayHighLight>
                  {i18n.text("block.video.config.loop")}
                </DisplayHighLight>
              }
            >
              <Switch
                size="small"
                checked={!!conf?.loop}
                onChange={(checked) => patch({ loop: checked })}
              />
            </FatForm.Item>
            <FatForm.Item
              colon={false}
              label={
                <DisplayHighLight>
                  {i18n.text("block.video.config.muted")}
                </DisplayHighLight>
              }
            >
              <Switch
                size="small"
                checked={!!conf?.muted}
                onChange={(checked) => patch({ muted: checked })}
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

export default VideoDisplay;

import React, { useState } from "react";
import styles from "./Toolbar.less";
import { ColorSelector, IconButton, Tip } from "components";
import {
  BoldOutlined,
  ItalicOutlined,
  UnderlineOutlined,
  CodeOutlined,
  OrderedListOutlined,
  UnorderedListOutlined,
  BlockOutlined,
  PictureOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { Button, Input, Popover } from "antd";
import { useI18n } from "hooks";
import classNames from "classnames";

type RichTextMark = "bold" | "italic" | "underline" | "code";
type RichTextBlock =
  | "paragraph"
  | "heading-one"
  | "heading-two"
  | "block-quote"
  | "numbered-list"
  | "bulleted-list"
  | "list-item";

interface ToolbarProps {
  className?: string;
  onMouseDownCapture?: React.MouseEventHandler<HTMLDivElement>;
  isMarkActive: (format: RichTextMark) => boolean;
  toggleMark: (format: RichTextMark) => void;
  markColor: () => string | undefined;
  setMarkColor: (color?: string) => void;
  isBlockActive: (format: RichTextBlock) => boolean;
  toggleBlock: (format: RichTextBlock) => void;
  enableMedia?: boolean;
  mediaUploading?: boolean;
  onMediaOpen?: () => void;
  onUploadImage?: () => void;
  onUploadVideo?: () => void;
  onInsertImageUrl?: (url: string) => void;
  onInsertVideoUrl?: (url: string) => void;
}

interface MediaInsertProps {
  title: string;
  icon: React.ReactNode;
  urlPlaceholder: string;
  loading?: boolean;
  onOpen?: () => void;
  onUpload?: () => void;
  onInsertUrl?: (url: string) => void;
}

const MediaInsert = (props: MediaInsertProps) => {
  const { title, icon, urlPlaceholder, loading, onOpen, onUpload, onInsertUrl } =
    props;
  const i18n = useI18n();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  const submit = () => {
    const next = url.trim();
    if (!next) {
      return;
    }
    onInsertUrl?.(next);
    setUrl("");
    setOpen(false);
  };

  return (
    <Tip type="tooltip" text={title} title={title}>
    <Popover
      open={open}
      trigger="click"
      placement="bottomLeft"
      onOpenChange={(next) => {
        if (next) {
          onOpen?.();
        }
        setOpen(next);
      }}
      content={
        <div
          className={styles.mediaPopover}
          data-rich-text-popover=""
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Button
            size="small"
            loading={loading}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onUpload?.();
              setOpen(false);
            }}
          >
            {i18n.text("block.richText.toolbar.upload")}
          </Button>
          <Input
            size="small"
            value={url}
            placeholder={urlPlaceholder}
            onChange={(e) => setUrl(e.target.value)}
            onPressEnter={submit}
          />
          <Button size="small" type="primary" onClick={submit}>
            {i18n.text("block.richText.toolbar.insert")}
          </Button>
        </div>
      }
    >
      <span onMouseDown={btnWrapMouseDown}>
        <IconButton type="icon" size={28} loading={loading}>
          {icon}
        </IconButton>
      </span>
    </Popover>
    </Tip>
  );
};

const btnWrapMouseDown: React.MouseEventHandler<HTMLSpanElement> = (e) => {
  e.preventDefault();
};

const Toolbar = (props: ToolbarProps) => {
  const {
    className,
    onMouseDownCapture,
    isMarkActive,
    toggleMark,
    markColor,
    setMarkColor,
    isBlockActive,
    toggleBlock,
    enableMedia,
    mediaUploading,
    onMediaOpen,
    onUploadImage,
    onUploadVideo,
    onInsertImageUrl,
    onInsertVideoUrl,
  } = props;
  const i18n = useI18n();

  return (
    <div
      className={classNames(styles.container, className)}
      onMouseDownCapture={onMouseDownCapture}
    >
      <Tip type="tooltip" title={i18n.text("block.richText.toolbar.bold")}>
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleMark("bold")}
            selected={isMarkActive("bold")}
          >
            <BoldOutlined />
          </IconButton>
        </span>
      </Tip>

      <Tip type="tooltip" title={i18n.text("block.richText.toolbar.italic")}>
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleMark("italic")}
            selected={isMarkActive("italic")}
          >
            <ItalicOutlined />
          </IconButton>
        </span>
      </Tip>

      <Tip
        type="tooltip"
        title={i18n.text("block.richText.toolbar.underline")}
      >
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleMark("underline")}
            selected={isMarkActive("underline")}
          >
            <UnderlineOutlined />
          </IconButton>
        </span>
      </Tip>

      <Tip type="tooltip" title={i18n.text("block.richText.toolbar.code")}>
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleMark("code")}
            selected={isMarkActive("code")}
          >
            <CodeOutlined />
          </IconButton>
        </span>
      </Tip>

      <span onMouseDown={btnWrapMouseDown}>
        <ColorSelector
          type="text"
          value={markColor()}
          allowClear={true}
          buttonType="icon"
          size={28}
          hintText={i18n.text("block.richText.toolbar.color")}
          onSelect={(c) => setMarkColor(c)}
        />
      </span>

      <div className={styles.divider} />

      <Tip type="tooltip" title={i18n.text("block.richText.toolbar.h1")}>
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleBlock("heading-one")}
            selected={isBlockActive("heading-one")}
          >
            <span className={styles.hText}>H1</span>
          </IconButton>
        </span>
      </Tip>

      <Tip type="tooltip" title={i18n.text("block.richText.toolbar.h2")}>
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleBlock("heading-two")}
            selected={isBlockActive("heading-two")}
          >
            <span className={styles.hText}>H2</span>
          </IconButton>
        </span>
      </Tip>

      <Tip
        type="tooltip"
        title={i18n.text("block.richText.toolbar.blockquote")}
      >
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleBlock("block-quote")}
            selected={isBlockActive("block-quote")}
          >
            <BlockOutlined />
          </IconButton>
        </span>
      </Tip>

      <Tip
        type="tooltip"
        title={i18n.text("block.richText.toolbar.orderedList")}
      >
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleBlock("numbered-list")}
            selected={isBlockActive("numbered-list")}
          >
            <OrderedListOutlined />
          </IconButton>
        </span>
      </Tip>

      <Tip
        type="tooltip"
        title={i18n.text("block.richText.toolbar.unorderedList")}
      >
        <span onMouseDown={btnWrapMouseDown}>
          <IconButton
            type="icon"
            size={28}
            onClick={() => toggleBlock("bulleted-list")}
            selected={isBlockActive("bulleted-list")}
          >
            <UnorderedListOutlined />
          </IconButton>
        </span>
      </Tip>

      {enableMedia ? (
        <>
          <div className={styles.divider} />
          <MediaInsert
            title={i18n.text("block.richText.toolbar.image")}
            icon={<PictureOutlined />}
            urlPlaceholder={i18n.text("block.richText.toolbar.imageUrl")}
            loading={mediaUploading}
            onOpen={onMediaOpen}
            onUpload={onUploadImage}
            onInsertUrl={onInsertImageUrl}
          />
          <MediaInsert
            title={i18n.text("block.richText.toolbar.video")}
            icon={<VideoCameraOutlined />}
            urlPlaceholder={i18n.text("block.richText.toolbar.videoUrl")}
            loading={mediaUploading}
            onOpen={onMediaOpen}
            onUpload={onUploadVideo}
            onInsertUrl={onInsertVideoUrl}
          />
        </>
      ) : null}
    </div>
  );
};

export default Toolbar;

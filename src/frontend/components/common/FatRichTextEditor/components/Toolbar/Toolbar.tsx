import React from "react";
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
} from "@ant-design/icons";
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
}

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
  } = props;
  const i18n = useI18n();

  const btnWrapMouseDown: React.MouseEventHandler<HTMLSpanElement> = (e) => {
    e.preventDefault();
  };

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
    </div>
  );
};

export default Toolbar;
